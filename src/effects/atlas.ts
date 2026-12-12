// Four turbulent volumes, projected along the view ray at 384 × 384. Red stores
// mean light transmission. Green and blue store the signed differences between
// opposing light directions. Alpha is integrated density. These are linear data.
export function createAtlas(gl: WebGL2RenderingContext, program: WebGLProgram): () => void {
  const image = new Image()
  image.src = new URL('./plumes.png', import.meta.url).href
  const atlas = gl.createTexture()
  const target = gl.TEXTURE_2D
  gl.useProgram(program)
  gl.uniform1i(gl.getUniformLocation(program, 'uPlumes'), 4)
  gl.activeTexture(gl.TEXTURE4)
  gl.bindTexture(target, atlas)
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(target, gl.TEXTURE_MAX_LEVEL, 5)
  gl.texImage2D(target, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([105, 128, 128, 186]))
  let uploaded = false
  return () => {
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(target, atlas)
    if (uploaded || !image.complete || !image.naturalWidth) return
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(target, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(target)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL)
    uploaded = true
  }
}

// Output is premultiplied. Zero alpha preserves the surface behind a light.
export const spriteGLSL = `
uniform sampler2D uPlumes;

float sprayNoise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec4 sprite(int kind, vec2 uv, vec3 color, float alpha, float angle, vec3 pos, float size, float fade) {
  vec2 p = uv * 2.0 - 1.0;
  float rr = dot(p, p);
  float edge = 1.0 - smoothstep(0.7, 1.0, rr);
  float a = alpha * fade * edge;
  vec3 tint = color * color;
  if (kind == 2) {
    float glow = 0.9 * exp2(-6.0 * rr) + 2.35 * exp2(-42.0 * rr) + 3.2 * exp2(-230.0 * rr);
    return vec4(tint * (a * glow), 0.0);
  }
  if (kind == 3) {
    float axis = p.x * p.x / (0.38 + uv.y);
    float line = uv.y * (1.0 - smoothstep(0.68, 0.99, p.y));
    vec3 beam = tint * (exp2(-5.0 * axis) + 4.1 * exp2(-50.0 * axis));
    beam += 0.92 * sqrt(tint) * exp2(-95.0 * axis);
    return vec4(beam * (line * a), 0.0);
  }
  if (kind == 4 || kind == 8) {
    float r = sqrt(rr);
    float width = max(0.012, fwidth(r));
    float crest = 1.0 - smoothstep(0.0, width * 1.6, abs(r - 0.84));
    float wake = exp2(-28.0 * abs(r - 0.82)) + 0.16 * exp2(-76.0 * abs(r - 0.75));
    if (kind == 8) {
      float gaps = sin(p.x * 17.0 + p.y * 8.0) * sin(p.y * 24.0 - p.x * 4.0);
      a *= smoothstep(-0.54, 0.30, gaps) * (crest + wake * 0.45);
      return vec4(tint * a, a * 0.62);
    }
    return vec4(tint * (a * (crest + wake * 0.65)), 0.0);
  }

  // Eight full turns separate the tiles. Angle within a tile follows the roll
  // of the plume. Light directions stay fixed in world space as the soot curls.
  float tileId = mod(floor(angle * 0.01989437 + 0.5), 4.0);
  vec2 tile = vec2(mod(tileId, 2.0), floor(tileId * 0.5));
  vec2 tex = vec2(uv.x, 1.0 - uv.y);
  if (kind == 7) {
    vec4 ash = texture(uPlumes, (tile + tex) * 0.5);
    float grit = sprayNoise(floor(p * 164.0));
    float soot = ash.a * (0.44 + 0.64 * grit) + 0.35 * (1.0 - smoothstep(0.0, 0.5, rr));
    a *= min(1.0, soot) * (1.0 - smoothstep(0.1, 0.94, rr));
    return vec4(tint * a, a);
  }

  bool fire = kind == 6;
  float phase = angle + uTime * (fire ? 5.6 : kind == 5 ? 2.8 : 0.97);
  vec2 roll = vec2(cos(phase), sin(phase));
  vec2 flowUV = (1.0 - tile) + 0.5 + (tex - 0.5) * 0.66 + roll * 0.14;
  vec2 flow = texture(uPlumes, flowUV * 0.5).gb - 0.5;
  vec2 warped = clamp(tex + flow * (fire ? 0.19 : 0.071), 0.01, 0.99);
  vec4 cloud = texture(uPlumes, (tile + warped) * 0.5);
  a *= cloud.a;
  if (a < 0.002) discard;
  if (fire) {
    // Narrow, white-hot filaments inside a much cooler orange shell.
    float heat = 0.72 - cloud.r + 0.72 * (cloud.g - cloud.b)
      + dot(flow, vec2(0.68, -0.62)) + 0.25 * (cloud.a - 0.72);
    vec3 flame = mix(vec3(0.081, 0.029, 0.018), tint * vec3(1.7, 0.55, 0.28), smoothstep(0.03, 0.46, heat));
    flame = mix(flame, vec3(4.0, 0.78, 0.045), smoothstep(0.47, 0.88, heat));
    flame = mix(flame, vec3(5.2, 3.2, 1.24), smoothstep(0.84, 1.17, heat));
    return vec4(flame * a, a * 0.97);
  }
  if (kind == 5) {
    float near = dot(pos - uEye, uForward) / max(size, 0.16);
    vec2 grid = warped * vec2(114.0, 170.0);
    float seed = sprayNoise(floor(grid));
    vec2 drop = fract(grid) - 0.5;
    float droplets = smoothstep(0.45, 0.93, seed) * (1.0 - smoothstep(0.01, 0.24, dot(drop, drop)));
    a *= smoothstep(0.28, 1.35, near) * (0.43 + 0.4 * cloud.r + 0.52 * droplets);
    return vec4(tint * (a * 1.13), a * 0.93);
  }

  vec2 xAxis = vec2(cos(angle), sin(angle));
  mat2 orient = mat2(xAxis, vec2(-xAxis.y, xAxis.x));
  vec2 gradient = orient * (cloud.gb - 0.5);
  vec2 key = vec2(dot(uRight, uSun), dot(uUp, uSun));
  float transmission = clamp(cloud.r + 1.35 * dot(gradient, key), 0.0, 1.0);
  float rim = (1.0 - cloud.a) * max(0.0, dot(uForward, uSun));
  vec3 scatter = vec3(0.142, 0.165, 0.21) + vec3(0.39, 0.42, 0.46) * cloud.r;
  scatter += vec3(0.95, 0.84, 0.69) * (transmission + rim * 1.15);
  vec2 plane = orient * p;
  vec3 samplePos = pos + (uRight * plane.x + uUp * plane.y) * size * 0.5;
  // The foot of a large billow receives less skylight than the rolling top.
  float occlusion = smoothstep(5.0, 14.0, size) * (1.0 - smoothstep(0.0, 10.0, samplePos.y));
  scatter *= 1.0 - vec3(0.54, 0.51, 0.45) * occlusion;
  for (int i = 0; i < uLightCount; ++i) {
    vec3 delta = (uLightPos[i].xyz - samplePos) / uLightPos[i].w;
    float d2 = dot(delta, delta);
    float w = max(0.0, 1.0 - d2);
    float bounce = (kind == 1 ? 0.25 : 0.57) * (0.25 + cloud.r) * w * w / (1.0 + 4.0 * d2);
    scatter += uLightColor[i].rgb * uLightColor[i].w * bounce;
  }
  float fog = 1.0 - exp(-max(0.0, distance(uEye, pos) - 8.0) * 0.003);
  vec3 lit = mix(tint * scatter, vec3(0.57, 0.67, 0.79), fog);
  return vec4(lit * a, a);
}
`
