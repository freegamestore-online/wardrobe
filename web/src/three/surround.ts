// A photographed place around the person: its picture behind them, its light on them, their shadow on its floor.
import {
  Color, DataTexture, DirectionalLight, EquirectangularReflectionMapping, FloatType, Group, LinearFilter, LinearSRGBColorSpace, Mesh, type PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  RepeatWrapping, RGBAFormat, type Scene, ShaderMaterial, ShadowMaterial, type Texture, Vector2, Vector3, type WebGLRenderer, type WebGLRenderTarget,
} from "three";

export interface Spot {
  /** Which way the main light comes from in the photo, and how strong it is. */
  dir: number[]; sun: number[];
  /** Turns the photo about the person. */
  yaw: number;
  /** How wide the photo is shown, in degrees from top to bottom, and where its horizon sits. */
  wide?: number; lift?: number;
  power?: number; soft?: number; fill?: number;
  /** How far the light is brought to white, how high the lamp hangs at least, how dark the shadow on the floor is, the edge light. */
  white?: number; up?: number; shade?: number; rim?: number;
}

export class Surround {
  readonly group = new Group();
  readonly lamp = new DirectionalLight("#fff", 1);
  readonly rim = new DirectionalLight("#fff", 0);
  private back: ShaderMaterial;
  private env: WebGLRenderTarget | null = null;
  private feet: ShaderMaterial;
  private readonly floor = new ShadowMaterial({ opacity: 0.4 });
  private readonly mid = { value: new Vector2() };
  private spot: Spot | null = null;

  constructor(readonly gl: WebGLRenderer, readonly scene: Scene, shadow = 2048) {
    this.back = new ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { map: { value: null }, px: { value: new Vector2(2048, 1024) }, look: { value: new Vector3() }, size: { value: new Vector2(1, 1) } },
      vertexShader: "varying vec2 at; void main(){ at = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
      fragmentShader: `uniform sampler2D map; uniform vec2 px; uniform vec3 look; uniform vec2 size; varying vec2 at;
        // Smooth reading between the dots of the picture, so a close view has no squares.
        vec4 smooth4(vec2 uv){ vec2 p = uv * px - 0.5, f = fract(p), b = floor(p);
          vec2 w0 = (1.0-f)*(1.0-f)*(1.0-f)/6.0, w1 = (4.0-6.0*f*f+3.0*f*f*f)/6.0, w3 = f*f*f/6.0, w2 = 1.0-w0-w1-w3;
          vec2 g0 = w0+w1, g1 = w2+w3, h0 = (b - 0.5 + w1/g0)/px, h1 = (b + 1.5 + w3/g1)/px;
          return (textureLod(map, vec2(h0.x,h0.y),0.0)*g0.x + textureLod(map, vec2(h1.x,h0.y),0.0)*g1.x)*g0.y + (textureLod(map, vec2(h0.x,h1.y),0.0)*g0.x + textureLod(map, vec2(h1.x,h1.y),0.0)*g1.x)*g1.y; }
        void main(){ vec3 d = normalize(vec3(at.x*size.x, at.y*size.y, -1.0));
          float c = cos(look.x), s = sin(look.x); d = vec3(d.x, d.y*c - d.z*s, d.y*s + d.z*c);
          c = cos(look.y); s = sin(look.y); d = vec3(d.x*c + d.z*s, d.y, -d.x*s + d.z*c);
          vec3 a = smooth4(vec2(atan(d.z, d.x)*0.15915494 + 0.5, asin(clamp(d.y,-1.0,1.0))*0.31830989 + 0.5)).rgb;
          gl_FragColor = vec4(a, 1.0); }`,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.back);
    quad.frustumCulled = false; quad.renderOrder = -10;
    const l = this.lamp;
    l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05;
    Object.assign(l.shadow.camera, { left: -7, right: 7, top: 11, bottom: -11, near: 5, far: 70 });
    // The photo is no flat floor, so a shadow may only fall near the feet. Further off it fades away.
    this.floor.onBeforeCompile = (s) => {
      s.uniforms.mid = this.mid;
      s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xz;");
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform vec2 mid; varying vec2 vAt; void main() {").replace("opacity * (", "opacity * (1.0 - smoothstep(1.0, 6.5, length(vAt - mid))) * (");
    };
    const floor = new Mesh(new PlaneGeometry(60, 60), this.floor);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.renderOrder = -9;
    // Where the soles press on the floor no light gets in.
    this.feet = new ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, uniforms: { a: { value: new Vector3() }, b: { value: new Vector3() }, c: { value: new Vector3() }, d: { value: new Vector3() } },
      vertexShader: "varying vec2 p; void main(){ p = (modelMatrix*vec4(position,1.0)).xz; gl_Position = projectionMatrix*viewMatrix*vec4(p.x, 0.01, p.y, 1.0); }",
      fragmentShader: `uniform vec3 a; uniform vec3 b; uniform vec3 c; uniform vec3 d; varying vec2 p;
        float foot(vec3 f){ vec2 d = (p - f.xy)/vec2(0.62, 1.35); return exp(-dot(d,d)*1.6); }
        float round2(vec3 a, vec3 b){ vec2 q = p-(a.xy+b.xy)*0.5; return exp(-dot(q, q)*0.09); }
        void main(){ float near = max(max(foot(a), foot(b)), max(foot(c), foot(d))), far = max(round2(a, b), round2(c, d)); gl_FragColor = vec4(0.02,0.015,0.01, 1.0-(1.0-0.72*near)*(1.0-0.34*far)); }`,
    });
    const under = new Mesh(new PlaneGeometry(26, 18), this.feet);
    under.rotation.x = -Math.PI / 2; under.renderOrder = -8; under.frustumCulled = false;
    this.group.add(quad, floor, under, l, l.target, this.rim, this.rim.target);
    scene.add(this.group);
  }

  set(picture: Texture, light: Float32Array, spot: Spot) {
    this.spot = spot;
    picture.wrapS = RepeatWrapping; picture.generateMipmaps = false; picture.minFilter = LinearFilter; picture.needsUpdate = true;
    this.back.uniforms.map!.value = picture;
    const im = picture.image as { width: number; height: number };
    (this.back.uniforms.px!.value as Vector2).set(im.width, im.height);
    // A camera sets its white by the room. So does this: lamps may stay warm, but skin never turns orange or blue.
    const mean = [0, 0, 0], lit = new Float32Array(light);
    for (let y = 0; y < 64; y++) { const w = Math.sin(((y + 0.5) / 64) * Math.PI); for (let i = y * 512; i < y * 512 + 512; i += 4) for (let k = 0; k < 3; k++) mean[k]! += Math.min(6, lit[i + k]!) * w; }
    const grey = (mean[0]! + mean[1]! + mean[2]!) / 3, fix = mean.map((m) => Math.pow(grey / m, spot.white ?? 0.6));
    for (let i = 0; i < lit.length; i++) if (i % 4 < 3) lit[i]! *= fix[i % 4]!;
    const t = new DataTexture(lit, 128, 64, RGBAFormat, FloatType);
    t.flipY = true; t.mapping = EquirectangularReflectionMapping; t.colorSpace = LinearSRGBColorSpace; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
    const pm = new PMREMGenerator(this.gl), was = this.env;
    this.env = pm.fromEquirectangular(t);
    this.scene.environment = this.env.texture; this.scene.environmentRotation.set(0, spot.yaw, 0); this.scene.environmentIntensity = spot.fill ?? 1;
    was?.dispose(); pm.dispose(); t.dispose();
    const sun = spot.sun.map((v, k) => v * fix[k]!), [x, y, z] = spot.dir as [number, number, number], c = Math.cos(spot.yaw), s = Math.sin(spot.yaw), e = Math.max(...sun) || 1;
    // The lamp keeps the side it has in the photo, but like a photographer it stays in front, a little to one side and well up.
    const X = x * c + z * s, Z = -x * s + z * c, side = Math.sign(X) || 1, az = Math.min(1.05, Math.max(0.5, Math.abs(Math.atan2(X, Z)))) * side, el = Math.max(spot.up ?? 0.75, Math.asin(Math.min(0.94, Math.max(0, y))));
    const to = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    this.lamp.color = new Color(sun[0]! / e, sun[1]! / e, sun[2]! / e).lerp(new Color("#fff"), 0.25);
    this.lamp.intensity = spot.power ?? Math.min(3.4, Math.max(1.5, e));
    this.lamp.position.copy(to).multiplyScalar(35).add(new Vector3(0, 8, 0)); this.lamp.target.position.set(0, 8, 0);
    this.floor.opacity = spot.shade ?? 0.34;
    // From behind on the other side, a thin edge of light parts the person from the room.
    this.rim.position.set(-Math.sin(az) * 20, 24, -16); this.rim.target.position.set(0, 9, 0); this.rim.intensity = spot.rim ?? 1.1;
    this.lamp.shadow.radius = spot.soft ?? 5;
  }

  /** Call before each picture is drawn. */
  frame(cam: PerspectiveCamera, a: Vector3, b: Vector3, c = a, e = b) {
    const d = cam.getWorldDirection(new Vector3()), u = this.back.uniforms, w = Math.tan(((this.spot?.wide ?? 62) * Math.PI) / 360);
    (u.look!.value as Vector3).set(Math.asin(d.y) + ((this.spot?.lift ?? 0) * Math.PI) / 180, Math.atan2(-d.x, -d.z) - (this.spot?.yaw ?? 0), 0);
    (u.size!.value as Vector2).set(w * cam.aspect, w);
    this.mid.value.set((a.x + b.x + c.x + e.x) / 4, (a.z + b.z + c.z + e.z) / 4);
    (this.feet.uniforms.a!.value as Vector3).set(a.x, a.z, 0); (this.feet.uniforms.b!.value as Vector3).set(b.x, b.z, 0);
    (this.feet.uniforms.c!.value as Vector3).set(c.x, c.z, 0); (this.feet.uniforms.d!.value as Vector3).set(e.x, e.z, 0);
  }
}
