/**
 * Full-screen mirror glaze. An ivory (white-chocolate) glaze pours down over the dark page: a wavy front
 * plus drip fingers (capsule SDFs smooth-unioned into the sheet), a height field for gloss, fake studio
 * reflections with a copper tint, and a soft contact shadow on the dark background beneath the front.
 */
export const glazeVertex = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`

export const glazeFragment = /* glsl */ `
  precision highp float;
  uniform float uProgress;
  uniform float uTime;
  uniform vec2 uRes;
  uniform vec3 uDark;
  uniform vec3 uIvory;
  uniform vec3 uCopper;
  varying vec2 vUv;

  float hash(float n){ return fract(sin(n) * 43758.5453123); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
    float n = i.x + i.y * 57.0;
    return mix(mix(hash(n), hash(n+1.0), f.x), mix(hash(n+57.0), hash(n+58.0), f.x), f.y);
  }
  float fbm(vec2 p){ float s=0.0; float a=0.5; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=0.5; } return s; }
  float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0); return mix(b, a, h) - k*h*(1.0-h); }
  float sdCapsule(vec2 p, vec2 a, vec2 b, float r){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*h)-r; }

  // signed distance to the glaze (negative inside). p.x in [0, aspect], p.y in [0,1] (1 = top)
  float glaze(vec2 p, float prog, float aspect){
    float front = mix(1.12, -0.55, prog);
    front += (fbm(vec2(p.x * 2.2, prog * 3.0)) - 0.5) * 0.07;
    // the poured sheet covers everything above the front: negative above, positive below
    float dist = front - p.y;
    for (int i = 0; i < 16; i++){
      float fi = float(i);
      float x = (fi + 0.5) / 16.0 * aspect + (hash(fi * 3.17) - 0.5) * aspect / 18.0;
      float w = mix(0.010, 0.032, hash(fi * 7.31));
      float len = mix(0.05, 0.36, hash(fi * 1.71)) * (0.35 + prog * 0.9);
      float dc = sdCapsule(p, vec2(x, front + 0.04), vec2(x, front - len), w);
      dist = smin(dist, dc, 0.045);
    }
    return dist;
  }

  void main(){
    float aspect = uRes.x / uRes.y;
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    float prog = uProgress;
    float d = glaze(p, prog, aspect);
    float aa = 1.5 / uRes.y;
    float inside = smoothstep(aa, -aa, d);

    // height field: rounded edges + slow flowing ripples
    float h = clamp(-d * 9.0, 0.0, 1.0);
    h = 1.0 - pow(1.0 - h, 2.0);
    h += (fbm(vec2(p.x * 3.0, p.y * 1.4 + uTime * 0.06)) - 0.5) * 0.18 * h;
    vec3 n = normalize(vec3(-dFdx(h) * uRes.y * 0.02, -dFdy(h) * uRes.y * 0.02, 1.0));

    vec3 L1 = normalize(vec3(-0.45, 0.65, 0.62));
    vec3 L2 = normalize(vec3(0.6, 0.2, 0.75));
    vec3 V = vec3(0.0, 0.0, 1.0);
    float spec = pow(max(dot(reflect(-L1, n), V), 0.0), 90.0) * 1.3 + pow(max(dot(reflect(-L2, n), V), 0.0), 40.0) * 0.35;
    float fres = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.5);
    vec3 env = mix(uCopper * 0.55, vec3(1.0, 0.97, 0.92), smoothstep(-0.4, 0.5, n.y));
    vec3 col = uIvory * (0.9 + 0.1 * h);
    col = mix(col, env, fres * 0.65);
    col += spec;
    // thin edge darkens slightly (meniscus)
    col *= mix(0.86, 1.0, smoothstep(0.0, 0.35, h));

    // background: exactly the page colour (no vignette, so the section edge is invisible) + the glaze's contact shadow
    float sh = glaze(p + vec2(0.0, 0.018), prog, aspect);
    float shadow = smoothstep(0.06, -0.01, sh) * 0.55;
    vec3 bg = uDark * (1.0 - shadow);

    vec3 outCol = mix(bg, col, inside);
    // settle exactly on the page ivory at the end so the hand-off to the Atelier section is seamless
    outCol = mix(outCol, uIvory, smoothstep(0.86, 1.0, prog));
    gl_FragColor = vec4(outCol, 1.0);
    #include <colorspace_fragment>
  }
`
