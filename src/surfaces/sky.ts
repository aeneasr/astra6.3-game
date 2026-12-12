/** All radiance values in this pass are linear. The renderer tone maps once, after bloom. */
export const skyGLSL = /* glsl */ `
uniform sampler2D matDome;

// The light in the panorama is at 60% of a turn. Rotate the dome so that
// the brightest clouds always sit behind the direct sun in the scene.
vec3 matAtmosphere(vec3 d, float lod) {
  vec2 rel = vec2(d.z * uSun.x - d.x * uSun.z, dot(d.xz, uSun.xz));
  float yaw = 0.623 + atan(rel.x, rel.y + 0.000001) * 0.15915494;
  float elevation = asin(clamp(d.y, 0.0, 1.0));
  // Raise the distant ridge a little and keep it fixed as the clouds drift.
  float low = 1.0 - smoothstep(0.0, 0.26, elevation);
  float v = 1.0 - elevation * (1.0 - 0.24 * low) * 0.63661977;
  yaw += 0.009 * sin(0.014 * uTime) * (1.0 - low);
  vec3 s = textureLod(matDome, vec2(yaw, v), lod).rgb;
  float clouds = 1.0 - smoothstep(0.06, 0.29, s.b - s.r);
  // Restore some of the brightness above display white lost in the LDR map.
  vec3 air = pow(s, vec3(2.84, 2.45, 2.13)) * vec3(0.58, 0.62, 1.01);
  float bright = smoothstep(0.70, 0.99, s.g);
  vec3 vapor = s * s * vec3(0.67, 0.80, 1.04) * (0.50 + 0.68 * bright)
    + vec3(1.16, 0.92, 0.65) * pow(s.r, 17.0);
  vec3 color = mix(air, vapor, clouds);
  vec3 haze = vec3(0.42, 0.54, 0.69) + vec3(0.26, 0.15, 0.065) * max(dot(d, uSun), 0.0);
  vec3 ridge = vec3(0.069, 0.132, 0.205) + s.r * vec3(0.35, 0.41, 0.39);
  color = mix(color, ridge, low * (1.0 - smoothstep(0.42, 0.76, s.b)));
  return mix(color, haze, low * 0.39);
}

vec3 matAmbient(vec3 dir) {
  vec3 sea = vec3(0.054, 0.076, 0.101) * (1.0 + 0.5 * dir.y);
  if (dir.y < -0.025) return sea;
  return mix(sea, matAtmosphere(dir, 2.25) * 0.76, smoothstep(-0.025, 0.22, dir.y));
}

vec3 sky(vec3 d) {
  // The headland is about 750 metres away. As the camera rises the coast
  // drops below the horizontal while the high clouds stay in place.
  float drop = clamp((uEye.y + 1.6) / 750.0, 0.0, 0.15);
  vec3 dome = d;
  dome.y += drop * (1.0 - smoothstep(0.0, 0.28, d.y));
  vec3 skyColor = matAtmosphere(dome, 0.0);
  // A long amber halo, a bright corona and a compact solar disc.
  float delta = max(0.0, 1.0 - dot(d, uSun));
  float haze = 0.28 * exp2(-delta * 14.0) + 1.12 * exp2(-delta * 127.0);
  float disc = 1.0 - smoothstep(0.000091, 0.000144, delta);
  skyColor += vec3(1.0, 0.72, 0.39) * (haze + 3.8 * exp2(-delta * 1250.0));
  skyColor += vec3(24.0, 19.0, 12.0) * disc;
  // Continue the fog at the far clip plane out to the visible horizon.
  return mix(hazeColor(d), skyColor, smoothstep(0.0, 0.042, dome.y));
}
`
