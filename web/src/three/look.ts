// What things are made of: skin, hair, eyes, cloth. Each takes the "air" of a point into account.
import { Color, DoubleSide, type Material, MeshPhysicalMaterial, MeshStandardMaterial, ShaderChunk, type Texture } from "three";

type Kind = "skin" | "hair" | "cloth" | "eye" | "wet";
const FALL: Record<Kind, string> = {
  // Light that bounces about in skin comes out red, so its shadows are warm and never grey.
  skin: "vec3 open = pow(vec3(shut), vec3(0.62, 1.0, 1.15));", hair: "vec3 open = vec3(shut * shut);", cloth: "vec3 open = vec3(pow(shut, 1.15));", eye: "vec3 open = vec3(shut * 0.62);", wet: "vec3 open = vec3(0.0);",
};
const PORES = `
  float rnd(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float grain(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rnd(i), rnd(i+vec2(1,0)), f.x), mix(rnd(i+vec2(0,1)), rnd(i+vec2(1,1)), f.x), f.y); }
  float pores(vec2 u){ return grain(u*900.0)*0.6 + grain(u*1900.0)*0.4; }`;

export function airy<T extends Material>(m: T, kind: Kind): T {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float air; varying float vAir;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAir = air;");
    let f = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vAir;\n${kind === "skin" ? PORES : ""}`);
    f = f.replace("#include <aomap_fragment>", `
      float shut = clamp(vAir, 0.0, 1.0); ${FALL[kind]}
      reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= clamp(shut*shut*1.1, 0.0, 1.0)${kind === "hair" ? " * (diffuse*1.2 + 0.12)" : kind === "wet" ? " * 0.05" : kind === "eye" ? " * 0.2" : ""};
      ${kind === "wet" ? "reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(0.035));" : ""}
      reflectedLight.directDiffuse *= mix(vec3(1.0), open, ${kind === "eye" ? "0.8" : "0.35"}); reflectedLight.directSpecular *= mix(1.0, shut, 0.7)${kind === "eye" ? " * 0.08" : ""};
      #ifdef USE_SHEEN
        sheenSpecularIndirect *= shut;
      #endif`);
    if (kind === "skin") {
      f = f.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        { float tone = dot(diffuseColor.rgb, vec3(0.33)); roughnessFactor = clamp(roughnessFactor + (grain(vMapUv*260.0)-0.5)*0.16 - tone*0.05, 0.2, 1.0); }`);
      f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float close = clamp(1.6 - fwidth(vMapUv.x)*1500.0, 0.0, 1.0);
          if (close > 0.0) { float h = pores(vMapUv); vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
            vec3 g = sign(det)*(dFdx(h)*r1 + dFdy(h)*r2); normal = normalize(abs(det)*normal - g*0.0011*close); } }`);
      f = f.replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>
        #undef RE_Direct
        void skinDirect(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial mat, inout ReflectedLight r) {
          RE_Direct_Physical(l, p, n, v, cc, mat, r);
          float d = dot(n, l.direction); vec3 w = vec3(0.45, 0.17, 0.09);
          vec3 wrap = clamp((vec3(d) + w) / (1.0 + w), 0.0, 1.0);
          r.directDiffuse += max(wrap * wrap - clamp(d, 0.0, 1.0), 0.0) * l.color * BRDF_Lambert(mat.diffuseColor) * vec3(1.0, 0.72, 0.6);
        }
        #define RE_Direct skinDirect`);
    }
    if (kind === "hair") {
      // Some hair pictures have shine painted in. It is held back, so the real light makes the shine.
      f = f.replace("#include <map_fragment>", `#include <map_fragment>
        { vec3 k = diffuseColor.rgb / max(diffuse, vec3(0.001)); float a = max(k.r, max(k.g, k.b)); diffuseColor.rgb *= (a > 0.4 ? 0.4 + (a - 0.4) * 0.35 : a) / max(a, 0.001) * 1.25; }`);
      // Two shines, as on real strands: a sharp pale one, and a wider one in the hair's own colour a little lower.
      f = f.replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>
        varying vec3 vStrand;
        #undef RE_Direct
        float band(vec3 t, vec3 h, float e){ float c = dot(t, h), s = sqrt(max(0.0, 1.0 - c*c)); return smoothstep(-1.0, 0.0, c) * pow(s, e); }
        void hairDirect(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial mat, inout ReflectedLight r) {
          float d = dot(n, l.direction), wrap = clamp(d*0.65 + 0.35, 0.0, 1.0);
          r.directDiffuse += wrap*wrap * l.color * BRDF_Lambert(mat.diffuseColor);
          float streak = dot(mat.diffuseColor, vec3(0.33)) / (dot(diffuse, vec3(0.33)) + 0.001);
          vec3 t = normalize(vStrand), h = normalize(l.direction + v); float lit = clamp(d*1.4 + 0.25, 0.0, 1.0);
          r.directSpecular += lit * l.color * (band(normalize(t + n*0.10), h, 120.0)*0.034 + band(normalize(t - n*0.12), h, 22.0)*0.13*(diffuse*0.8+0.075)) * clamp(streak*1.5 - 0.3, 0.0, 1.0);
        }
        #define RE_Direct hairDirect`);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 strand; varying vec3 vStrand;").replace("#include <skinnormal_vertex>", "#include <skinnormal_vertex>\n vec3 st = strand.xyz;\n#ifdef USE_SKINNING\n st = (skinMatrix * vec4(st, 0.0)).xyz;\n#endif\n vStrand = normalize((modelViewMatrix * vec4(st, 0.0)).xyz);");
    }
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `airy-${kind}`;
  return m;
}

/** Skin from pale (-1) to deep (1) around what the photo shows. */
export const tan = (t: number) => (t < 0 ? new Color(1 - t * 0.12, 1 - t * 0.12, 1 - t * 0.14) : new Color(1 - t * 0.3, 1 - t * 0.46, 1 - t * 0.56));
export const skin = (map: Texture, tone = 0) => airy(new MeshPhysicalMaterial({ map, color: tan(tone), roughness: 0.56, specularIntensity: 0.7, sheen: 0.18, sheenRoughness: 0.5 }), "skin");
export const hair = (map: Texture, color: Color, o: object) => airy(new MeshStandardMaterial({ map, color, roughness: 0.62, side: DoubleSide, ...o }), "hair");
export const cloth = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => airy(new MeshStandardMaterial(o), "cloth");
export const eye = (m: Material) => airy(m, "eye");
export const wet = (m: Material) => airy(m, "wet");

/** How bright scenes are brought down to a screen: gentle in the whites like film, with full blacks and honest colour. */
export const TONE = `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = clamp(AgXToneMapping(color), 0.0, 1.0);
  c = pow(c, vec3(1.28)) * 1.12;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return clamp(mix(vec3(l), c, 1.22), 0.0, 1.0);
}`;
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", TONE);
