/**
 * Collection image planes. Plane geometry is 1×1 and sized to the DOM card in px in the vertex shader (orthographic camera).
 * Vertex: the plane bends like a sheet of pastry with scroll velocity and tilts toward the pointer.
 * Fragment: "cover" fit, arch mask (the bakery's arches), hover ripple from the pointer, RGB split driven by
 * hover + velocity, and a slow zoom.
 */
export const distortVertex = /* glsl */ `
  uniform float uVel;
  uniform vec2 uPlane;
  uniform vec2 uTilt;
  varying vec2 vUv;
  void main(){
    vUv = uv;
    vec3 p = position;
    float bend = sin(uv.x * 3.14159265);
    p.y += bend * uVel * 0.045;
    p.x += (uv.y - 0.5) * uVel * 0.03;
    p.xy *= uPlane;

    // 3D tilt toward the pointer (radians: x = pitch, y = yaw), with a fake perspective because the
    // camera is orthographic. The side under the cursor recedes, so the card turns to face it.
    float cx = cos(uTilt.x), sx = sin(uTilt.x);
    float cy = cos(uTilt.y), sy = sin(uTilt.y);
    p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
    p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
    p.xy *= 1400.0 / (1400.0 - p.z);
    p.z = 0.0;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

export const distortFragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec2 uPlane;
  uniform vec2 uImage;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uVel;
  uniform float uTime;
  varying vec2 vUv;

  vec2 cover(vec2 uv){
    float pa = uPlane.x / uPlane.y;
    float ia = uImage.x / uImage.y;
    vec2 s = pa > ia ? vec2(1.0, ia / pa) : vec2(pa / ia, 1.0);
    return (uv - 0.5) * s + 0.5;
  }

  void main(){
    vec2 uv = vUv;
    // arch mask in px
    vec2 px = uv * uPlane;
    float r = uPlane.x * 0.5;
    vec2 c = vec2(r, uPlane.y - r);
    float d = px.y > c.y ? length(px - c) - r : max(abs(px.x - r) - r, -px.y);
    float mask = 1.0 - smoothstep(-1.0, 1.0, d);
    if (mask <= 0.0) discard;

    // ripple around the pointer (aspect-correct)
    vec2 asp = vec2(uPlane.x / uPlane.y, 1.0);
    vec2 dv = (uv - uMouse) * asp;
    float dist = length(dv);
    float wave = sin(dist * 34.0 - uTime * 4.5) * exp(-dist * 5.5) * uHover;
    vec2 duv = uv + normalize(dv + 1e-5) / asp * wave * 0.011;
    duv = (duv - 0.5) * (1.0 - 0.07 * uHover) + 0.5;
    vec2 t = cover(duv);

    float shift = 0.0035 * uHover + abs(uVel) * 0.006;
    vec2 dir = vec2(1.0, 0.25);
    float cr = texture2D(uTex, t + dir * shift).r;
    float cg = texture2D(uTex, t).g;
    float cb = texture2D(uTex, t - dir * shift).b;
    vec3 col = vec3(cr, cg, cb);
    // warm lift under the cursor
    col += vec3(0.06, 0.04, 0.015) * exp(-dist * 4.0) * uHover;
    gl_FragColor = vec4(col * mask, mask);
  }
`
