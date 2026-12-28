// How much open air each point sees: under the chin, in the eye sockets, between arm and body, inside folds.
// The person is looked at from many sides; a point that is hidden from a side gets no light from there.
import { BufferAttribute, type Bone, Matrix4, MeshDepthMaterial, NoBlending, NearestFilter, OrthographicCamera, RGBADepthPacking, DoubleSide, type Mesh, type Scene, type SkinnedMesh, Vector3, WebGLRenderTarget, type WebGLRenderer, Color } from "three";

const N = 256;
export function openAir(gl: WebGLRenderer, scene: Scene, meshes: SkinnedMesh[], solid: Mesh[], head: Bone, sides = 40) { for (const _ of airing(gl, scene, meshes, solid, head, sides)) void _; }
/** The same work in small bites: between two bites the scene may be drawn as usual. */
export function* airing(gl: WebGLRenderer, scene: Scene, meshes: SkinnedMesh[], solid: Mesh[], head: Bone, sides = 40): Generator<void> {
  const rt = new WebGLRenderTarget(N, N, { minFilter: NearestFilter, magFilter: NearestFilter }), mat = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, blending: NoBlending, side: DoubleSide });
  const cam = new OrthographicCamera(), px = new Uint8Array(N * N * 4), was = { t: gl.getRenderTarget(), c: gl.getClearColor(new Color()), a: gl.getClearAlpha(), s: gl.shadowMap.enabled };
  const shown = new Map<object, boolean>();
  const parts = meshes.map((m) => ({ m, ...posed(m), sum: new Float32Array(m.geometry.attributes.position!.count), all: new Float32Array(m.geometry.attributes.position!.count) }));
  const hc = new Vector3().setFromMatrixPosition(head.matrixWorld).add(new Vector3(0, 0.75, 0.3)), mid = new Vector3(hc.x, 8.2, hc.z);
  const start = () => { shown.clear(); scene.traverse((o) => { if ((o as SkinnedMesh).isMesh) { shown.set(o, o.visible); o.visible = solid.includes(o as Mesh); } }); gl.setClearColor(0xffffff, 1); gl.shadowMap.enabled = false; scene.overrideMaterial = mat; };
  const stop = () => { scene.overrideMaterial = null; gl.setRenderTarget(was.t); gl.setClearColor(was.c, was.a); gl.shadowMap.enabled = was.s; shown.forEach((v, o) => { (o as SkinnedMesh).visible = v; }); };
  for (const [c, r, inner] of [[mid, 9.6, false], [hc, 2.6, true]] as const) {
    cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 0; cam.far = 40; cam.updateProjectionMatrix();
    const cell = (2 * r) / N;
    for (let k = 0; k < sides; k++) {
      const y = 1 - ((k + 0.5) / sides) * 1.45, q = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996323, d = new Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
      cam.position.copy(c).addScaledVector(d, 20); cam.up.set(0, Math.abs(y) > 0.95 ? 0 : 1, Math.abs(y) > 0.95 ? 1 : 0); cam.lookAt(c); cam.updateMatrixWorld(true);
      start(); gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); gl.readRenderTargetPixels(rt, 0, 0, N, N, px); stop();
      const e = cam.matrixWorldInverse.elements;
      for (const p of parts) {
        const { P, Q, sum, all } = p;
        for (let i = 0; i < sum.length; i++) {
          const x = P[i * 3]!, yy = P[i * 3 + 1]!, z = P[i * 3 + 2]!, inside = Math.abs(yy - hc.y) < 2 && Math.abs(x - hc.x) < 2;
          if (inside !== inner) continue;
          const nx = Q[i * 3]!, ny = Q[i * 3 + 1]!, nz = Q[i * 3 + 2]!, w = nx * d.x + ny * d.y + nz * d.z;
          if (w <= 0.02) continue;
          const o = cell * 1.3, X = x + nx * o, Y = yy + ny * o, Z = z + nz * o;
          const u = ((e[0]! * X + e[4]! * Y + e[8]! * Z + e[12]!) / r * 0.5 + 0.5) * N - 0.5, v = ((e[1]! * X + e[5]! * Y + e[9]! * Z + e[13]!) / r * 0.5 + 0.5) * N - 0.5, depth = -(e[2]! * X + e[6]! * Y + e[10]! * Z + e[14]!) / 40;
          all[i]! += w;
          // Four neighbours, so an edge fades and does not step.
          const u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
          let open = 0;
          for (let n = 0; n < 4; n++) {
            const uu = u0 + (n & 1), vv = v0 + (n >> 1), f = (n & 1 ? fu : 1 - fu) * (n >> 1 ? fv : 1 - fv);
            if (uu < 0 || vv < 0 || uu >= N || vv >= N) { open += f; continue; }
            const j = (vv * N + uu) * 4, at = (px[j]! + px[j + 1]! / 256 + px[j + 2]! / 65536) / 256 * (256 / 255);
            if (depth <= at + (cell * 1.2) / 40) open += f;
          }
          sum[i]! += open * w;
        }
      }
      yield;
    }
  }
  for (const p of parts) p.m.geometry.setAttribute("air", new BufferAttribute(p.sum.map((s, i) => (p.all[i]! ? s / p.all[i]! : 1)), 1));
  rt.dispose(); mat.dispose();
}

/** Where every point stands once the bones have moved it. */
export function posed(m: SkinnedMesh) {
  const g = m.geometry, p = g.attributes.position!.array, n = g.attributes.normal!.array, si = g.attributes.skinIndex!.array, sw = g.attributes.skinWeight!.array, c = p.length / 3;
  const mats = m.skeleton.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, m.skeleton.boneInverses[i]!).elements), P = new Float32Array(c * 3), Q = new Float32Array(c * 3);
  for (let i = 0; i < c; i++) for (let k = 0; k < 4; k++) {
    const w = sw[i * 4 + k]!;
    if (!w) continue;
    const e = mats[si[i * 4 + k]!]!, x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!, a = n[i * 3]!, b = n[i * 3 + 1]!, d = n[i * 3 + 2]!;
    for (let j = 0; j < 3; j++) { P[i * 3 + j]! += w * (e[j]! * x + e[4 + j]! * y + e[8 + j]! * z + e[12 + j]!); Q[i * 3 + j]! += w * (e[j]! * a + e[4 + j]! * b + e[8 + j]! * d); }
  }
  return { P, Q };
}
