/** Gold dust: drifting points with depth-of-field bokeh (size + softness grow away from the focus plane). */
export const dustVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uDrift;
  uniform float uPixelRatio;
  uniform float uFocus;
  uniform vec3 uBox;
  varying float vAlpha;
  varying float vCoc;
  void main() {
    vec3 p = position;
    float t = uDrift;
    p.y = mod(p.y + t * (0.12 + aSeed * 0.18) + uBox.y, uBox.y * 2.0) - uBox.y;
    p.x += sin(uTime * 0.35 + aSeed * 21.0) * 0.22;
    p.z += cos(uTime * 0.28 + aSeed * 13.0) * 0.22;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = -mv.z;
    float coc = clamp(abs(depth - uFocus) / uFocus * 1.7, 0.0, 1.0);
    vCoc = coc;
    gl_PointSize = aSize * uPixelRatio * (1.0 + coc * 9.0) * (26.0 / max(depth, 0.5));
    float tw = 0.55 + 0.45 * sin(uTime * (1.2 + aSeed) + aSeed * 40.0);
    vAlpha = tw * mix(1.0, 0.07, coc);
    gl_Position = projectionMatrix * mv;
  }
`

export const dustFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vCoc;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float sharp = smoothstep(0.5, 0.05, d);
    float disc = smoothstep(0.5, 0.42, d) * (0.6 + 0.4 * smoothstep(0.28, 0.47, d));
    float a = mix(sharp, disc, vCoc) * vAlpha * uOpacity;
    if (a < 0.002) discard;
    vec3 col = mix(uColor, uColor2, vCoc);
    gl_FragColor = vec4(col * a, a);
  }
`

/** Volumetric-looking cone of light from above. */
export const beamVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    vec3 v = normalize(cameraPosition - wp.xyz);
    vFacing = abs(dot(n, v));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`
export const beamFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    float along = smoothstep(0.0, 0.55, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
    float edge = pow(vFacing, 2.2);
    float flicker = 0.85 + 0.15 * sin(uTime * 0.7 + vUv.x * 31.0) * sin(uTime * 0.4 + vUv.y * 9.0);
    float a = along * edge * flicker * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`
