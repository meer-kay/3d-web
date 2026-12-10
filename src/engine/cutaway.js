import * as THREE from 'three'

// ---------------------------------------------------------------------------
// X-ray cutaway: any material passed through cutaway() gets holes cut in it
// wherever the screen-space "reveal mask" is. The mask is a noisy blob that
// follows the mouse (plus a short trail), and a global dissolve (uReveal) that
// can burn the whole casing away. Everything behind it (the moving internals)
// shows through, with a glowing edge where the metal was cut.
// ---------------------------------------------------------------------------

export const TRAIL = 12

export const cutawayUniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  uTrail: { value: Array.from({ length: TRAIL }, () => new THREE.Vector3(0.5, 0.5, 0)) },
  uReveal: { value: 0 },
  uEdgeColor: { value: new THREE.Color('#ff6a2a').multiplyScalar(4) },
}

// Ashima Arts 3D simplex noise (MIT)
const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`

const HEADER = /* glsl */ `
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uTrail[${TRAIL}];
uniform float uReveal;
uniform vec3 uEdgeColor;
${SIMPLEX}

// 0 = solid casing, 1 = fully cut away. Cut happens above 0.5.
float cutawayMask() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  float n = snoise(vec3(uv * asp * 3.5, uTime * 0.25));
  float n2 = snoise(vec3(uv * asp * 11.0, uTime * 0.6));

  // Mouse blob + trail. Noise pushes the edge in and out so it looks organic.
  float m = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec3 t = uTrail[i];
    float r = t.z;
    if (r <= 0.0001) continue;
    float d = length((uv - t.xy) * asp) + n * r * 0.35 + n2 * 0.012;
    m = max(m, 1.0 - smoothstep(r * 0.55, r, d));
  }

  // Global dissolve: burns the casing away in noisy patches as uReveal goes 0 -> 1.
  float g = clamp((uReveal * 1.3 - (n * 0.5 + 0.5) - n2 * 0.08) * 4.0 + 0.5, 0.0, 1.0);
  return max(m, uReveal >= 0.999 ? 1.0 : g * step(0.001, uReveal));
}
`

export function cutaway(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cutawayUniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEADER}`)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float cutM = cutawayMask();
        if (cutM > 0.5) discard;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `// hot glowing rim where the metal is cut (values > 1 feed the bloom pass)
        float rim = smoothstep(0.28, 0.5, cutM);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uEdgeColor, rim * rim);
        #include <dithering_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'cutaway'
  return material
}

// Procedural casting texture: fine grain + blotches, used as bump + roughness
// so flat surfaces read as sand-cast metal instead of plastic.
function castingTexture() {
  const size = 256
  // Soft blotches: random values on a coarse grid, scaled up with smoothing.
  const coarse = document.createElement('canvas')
  coarse.width = coarse.height = 24
  const cctx = coarse.getContext('2d')
  const cimg = cctx.createImageData(24, 24)
  for (let i = 0; i < 24 * 24; i++) {
    const v = 135 + Math.random() * 40
    cimg.data.set([v, v, v, 255], i * 4)
  }
  cctx.putImageData(cimg, 0, 0)

  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(coarse, 0, 0, size, size)

  // Fine sand-cast grain on top.
  const img = ctx.getImageData(0, 0, size, size)
  for (let i = 0; i < size * size; i++) {
    const g = (Math.random() - 0.5) * 60
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = Math.min(255, Math.max(0, img.data[i * 4 + k] + g))
  }
  ctx.putImageData(img, 0, 0)

  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  return tex
}
export const casting = typeof document !== 'undefined' ? castingTexture() : null

const std = (params) => cutaway(new THREE.MeshStandardMaterial(params))
const phys = (params) => cutaway(new THREE.MeshPhysicalMaterial(params))

// Exterior materials (all cut by the mask)
export const castMetal = std({ color: '#5b616a', metalness: 0.7, roughness: 0.55, roughnessMap: casting, bumpMap: casting, bumpScale: 0.6 })
export const polishedAlu = std({ color: '#c9ced4', metalness: 1, roughness: 0.14 })
export const chrome = std({ color: '#f2f4f6', metalness: 1, roughness: 0.04 })
export const blackPlastic = std({ color: '#16181b', metalness: 0.1, roughness: 0.45 })
export const rubberHose = std({ color: '#0f1012', metalness: 0, roughness: 0.75 })
export const anodized = std({ color: '#2c6fd6', metalness: 0.8, roughness: 0.3 })
// Powder-coated valve covers with a clear lacquer on top
export const paint = phys({ color: '#e8541c', metalness: 0.2, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 })
