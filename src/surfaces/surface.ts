import { materials as m } from '../render/materialIds'

/** Texture inputs and artist colors are sRGB. Normals and material properties are linear. */
export const surfaceGLSL = /* glsl */ `
uniform sampler2D matBrick;
uniform sampler2D matBrickNormal;
uniform sampler2D matConcrete;
uniform sampler2D matConcreteNormal;
uniform sampler2D matAsphalt;
uniform sampler2D matAsphaltNormal;
uniform sampler2D matNoise;
uniform sampler2D matCanopy;
uniform sampler2D matFracture;

float matHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}

// Project the face with +V pointing up on walls and north on the ground.
vec2 matProject(vec3 p, vec3 n) {
  if (abs(n.y) > 0.707) return vec2(p.x, -p.z * sign(n.y));
  if (abs(n.x) > abs(n.z)) return vec2(-p.z * sign(n.x), p.y);
  return vec2(p.x * sign(n.z), p.y);
}

// Keep mortar and grout visible below one pixel without distant aliasing.
float matJoint(vec2 p, vec2 block, float width) {
  vec2 aa = max(fwidth(p), vec2(0.0001));
  vec2 d = abs(fract(p / block + 0.5) - 0.5) * block;
  vec2 line = 1.0 - smoothstep(width - aa * 0.5, width + aa * 0.5, d);
  line *= min(vec2(1.0), 3.0 * width / aa);
  return max(line.x, line.y);
}

vec3 matWindow(vec3 tint, vec2 point, vec2 extent, vec3 origin, vec3 ray,
               out float emission, out float mirror) {
  emission = 0.0;
  mirror = 1.0;
  bool tower = extent.y >= 6.0;
  vec2 count = tower ? max(floor(extent / vec2(1.85, 3.15) + 0.5), 1.0) : vec2(1.0);
  vec2 pane = extent / count;
  vec2 uv = clamp(point / extent + 0.5, 0.0, 0.99999) * count;
  vec2 offset = fract(uv) - 0.5;
  vec2 edge = (0.5 - abs(offset)) * pane;
  // Ambience varies by room. Railcar and vehicle glazing use a continuous tint.
  vec2 seed = floor(uv) + floor(origin.xy * 2.0) + floor(origin.zy * 3.0);
  float variant = matHash(seed);
  float light = matHash(seed + vec2(13.71, 5.19));
  bool shop = !tower && origin.y < 3.2;
  float lit = shop ? 0.38 + 0.62 * light : smoothstep(0.84, 0.9, light);
  vec3 base = tint * vec3(0.85, 1.04, 0.99) * (0.58 + 0.69 * variant);
  vec3 lamp = vec3(1.0, 0.76, 0.43);

  if (tower) {
    // At skyline distances the cornices are geometry. Mullions, spandrels
    // and lights read as a single texture with anti-aliased edges.
    vec2 aa = min(0.5 * fwidth(point), vec2(0.55));
    vec2 mullion = smoothstep(vec2(0.105, 0.37) - aa, vec2(0.14, 0.47) + aa, edge);
    float open = mullion.x * mullion.y;
    mirror = 0.12 + 0.88 * open;
    emission = lit * open * 0.42;
    vec3 paneTint = mix(base, lamp, lit * 0.41);
    return mix(tint * 0.63 + vec3(0.06, 0.055, 0.045), paneTint, open);
  }

  // The viewing ray enters a box behind the glass. The nearest plane gives
  // a fixed floor, ceiling, jamb or back wall as the camera moves past it.
  vec3 room = vec3(pane * vec2(0.68, 0.59), 2.8 + variant * 2.5);
  vec3 start = vec3(offset * pane, 0.0);
  vec3 times = (room - sign(ray) * start) / max(abs(ray), vec3(0.001));
  vec3 hit = start + ray * min(min(times.x, times.y), times.z);
  bool ceiling = times.y < min(times.x, times.z) && ray.y > 0.0;
  bool backWall = times.z < min(times.x, times.y);
  float depth = -hit.z / room.z;
  base *= 1.14 - 0.49 * depth;
  if (backWall) {
    vec2 grid = vec2(hit.x * 0.74 + variant, hit.y * 0.53);
    vec2 d = abs(fract(grid) - 0.5);
    float panel = (1.0 - smoothstep(0.41, 0.43, d.x)) * (1.0 - smoothstep(0.38, 0.43, d.y));
    base *= 0.53 + 0.54 * panel;
    base += lamp * lit * panel * 0.25;
  } else if (ceiling) {
    vec2 grid = abs(fract(hit.xz / vec2(1.8, 1.91) + vec2(0.50, 0.78)) - 0.5);
    float fixture = (1.0 - smoothstep(0.26, 0.30, grid.x)) * (1.0 - smoothstep(0.047, 0.074, grid.y));
    base = mix(base * 1.06, mix(vec3(0.77, 0.9, 0.94), lamp, lit), fixture * (0.55 + lit * 0.41));
    emission = fixture * (0.30 + lit * 1.38);
  } else {
    base *= 0.74;
  }
  base = mix(base, lamp, lit * (0.18 + 0.11 * depth));
  emission += lit * 0.39;

  if (shop) {
    // Thin brass shelves, a fascia and pools of light inside the display case.
    vec2 display = start.xy + ray.xy * (0.72 / max(abs(ray.z), 0.06));
    float spot = 1.0 - smoothstep(0.09, 0.43, abs(fract(display.x * 0.82) - 0.5));
    float halo = spot * smoothstep(0.09, 0.83, display.y / room.y);
    float shelf = 1.0 - smoothstep(0.012, 0.057, abs(display.y + 0.54));
    base = mix(base, lamp, 0.47 * shelf + 0.57 * halo);
    emission += 0.57 * shelf + 0.81 * halo;
  }

  // A few bays have a shade pulled across the upper part of the window.
  float down = shop ? 0.0 : max(0.0, variant - 0.57) * 1.95;
  float blind = smoothstep(0.50, 0.51, offset.y + down);
  float slats = cos(point.y * 119.0) * (1.0 - smoothstep(0.01, 0.045, fwidth(point.y)));
  vec3 cloth = tint * 0.73 + vec3(0.18, 0.16, 0.13) + 0.084 * slats;
  base = mix(base, cloth, blind * 0.83);
  emission *= 1.0 - 0.82 * blind;
  mirror = (0.67 + 0.24 * variant) * (1.0 - 0.35 * lit);
  return base * (0.63 + 0.37 * smoothstep(0.0, 0.12, min(edge.x, edge.y)));
}

vec3 surface(int mat, vec3 color, vec3 pos, vec3 origin, vec3 localPos, vec3 localNormal, vec3 size,
             inout vec3 normal, vec3 view, float repeatScale, float damage,
             out float roughness, out float metallic, out float reflectivity, out float emission) {
  roughness = 0.68;
  metallic = 0.0;
  reflectivity = 0.0;
  emission = 0.0;
  if (mat == ${m.plain}) return color;
  if (mat == ${m.glow}) {
    emission = 1.0;
    return color;
  }
  vec2 point = matProject(localPos, localNormal);
  vec2 extent = max(abs(matProject(size, localNormal)), 0.001);
  // The instance stream reserves the sign for detached and moving objects.
  // Once a panel breaks loose its texture follows the panel, not the street.
  bool moving = repeatScale < 0.0;
  repeatScale = abs(repeatScale);
  vec2 face = point * repeatScale;
  vec2 edge = extent * 0.5 - abs(point);
  vec3 axis = normal;
  float ndv = clamp(dot(normal, view), 0.0, 1.0);
  float grazing = (1.0 - ndv) * (1.0 - ndv) * (1.0 - ndv);
#ifdef SMALL
  // Software rasterizers use one or two material lookups and geometric
  // normals. Keep the markings, water, window lights and skyline readable.
  if (mat == ${m.asphalt} || mat == ${m.stripe}) {
    float level = texture(matNoise, pos.xz * vec2(0.051, 0.073)).r;
    float pool = smoothstep(0.53, 0.59, level);
    float grain = texture(matAsphalt, pos.xz * 0.305).g;
    if (mat == ${m.asphalt}) color *= vec3(1.05, 0.87, 0.67) * grain * (2.92 - 0.58 * pool);
    else color *= 0.68 + 0.77 * grain;
    roughness = 0.68 - pool * 0.53;
    reflectivity = (0.022 + 0.38 * pool) * (0.5 + grazing);
  } else if (mat == ${m.glass}) {
    roughness = 0.16;
    reflectivity = 0.14 + 0.37 * grazing;
    if (!moving && extent.y >= 1.3 && extent.x >= 0.6) {
      vec2 count = extent.y >= 6.0 ? max(vec2(1.0), floor(extent / vec2(1.85, 3.15) + 0.5)) : vec2(1.0);
      vec2 uv = (point / extent + 0.5) * count;
      vec2 d = abs(fract(uv) - 0.5);
      float room = step(d.x, 0.46) * step(d.y, 0.42);
      float lit = matHash(floor(uv) + floor(origin.xy + 2.0 * origin.zy));
      emission = room * (origin.y < 3.2 ? 0.38 : step(0.85, lit) * 0.27);
      color = mix(color * (0.56 + room * 0.39), vec3(1.0, 0.76, 0.43), emission);
    }
  } else if (mat == ${m.water}) {
    vec4 wave = texture(matNoise, pos.xz * vec2(0.08, 0.16) - uTime * vec2(0.03, 0.15));
    float foam = smoothstep(0.38, 0.71, wave.r) * (1.0 - pow(abs(normal.y), 4.0));
    color = mix(color, vec3(0.83, 0.98, 0.95), foam);
    normal.xz += (wave.gb - 0.5) * 0.37;
    reflectivity = (0.23 + 0.73 * grazing) * (1.0 - foam);
    roughness = 0.16 + 0.46 * foam;
  } else if (mat == ${m.leaves}) {
    color *= 0.28 + 1.01 * texture(matCanopy, face * 0.61).b;
    emission = 0.08;
  } else if (mat == ${m.brick} || mat == ${m.stone} || mat == ${m.concrete} || mat == ${m.sidewalk}) {
    vec2 p = moving ? face : matProject(pos, normal) * repeatScale;
    if (mat == ${m.brick}) color *= texture(matBrick, p * vec2(0.383, -0.374)).rgb / vec3(0.628, 0.516, 0.441);
    else color *= 0.25 + 1.47 * texture(matConcrete, p * vec2(0.422, -0.422)).g;
  } else if (mat == ${m.metal} || mat == ${m.paint}) {
    metallic = mat == ${m.metal} ? 0.77 : 0.10;
    roughness = 0.32;
  }
#else
  vec3 tangent = abs(normal.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(normal.z, 0.0, -normal.x));
  vec3 bitangent = cross(normal, tangent);
  vec2 slope = vec2(0.0);

  if (mat == ${m.asphalt} || mat == ${m.stripe}) {
    // The paint and the road share a world-space water level, down to the grit.
    vec2 p = pos.xz;
    vec4 broad = texture(matNoise, p * vec2(0.051, 0.073));
    vec4 variation = texture(matNoise, p * 0.217 + vec2(0.12, 0.71));
    vec2 uv = p * 0.305 + 0.093 * vec2(broad.r, variation.r);
    const mat2 angle = mat2(0.8525, 0.5227, -0.5227, 0.8525);
    vec2 repair = angle * uv * 0.81;
    float seam = smoothstep(0.36, 0.62, variation.r);
    vec3 stone = mix(texture(matAsphalt, uv).rgb, texture(matAsphalt, repair).rgb, seam);
    vec2 aggregate = mix(texture(matAsphaltNormal, uv).xy - 0.5,
      (texture(matAsphaltNormal, repair).xy - 0.5) * angle, seam);
    float level = broad.r * 0.66 + variation.r * 0.34 - (stone.g - 0.35) * 0.19;
    float wet = smoothstep(0.42, 0.58, level);
    float pool = smoothstep(0.534, 0.557, level);
    float grain = clamp(stone.g * 2.84, 0.33, 1.75);
    if (mat == ${m.stripe}) {
      float chips = texture(matNoise, p * 0.64).r + (stone.g - 0.35) * 1.18;
      float intact = smoothstep(0.19, 0.29, chips + clamp(min(edge.x, edge.y) * 8.0, 0.0, 0.08));
      color = mix(vec3(0.21, 0.24, 0.28) * grain, color * (0.70 + grain * 0.27), intact);
    } else {
      color *= vec3(1.05, 0.87, 0.67) * grain * (0.78 + variation.r * 0.49);
    }
    color *= 1.03 - 0.20 * wet - 0.08 * pool;
    roughness = mix(0.73 - wet * 0.31, 0.095, pool);
    reflectivity = (0.005 + 0.079 * wet + 0.34 * pool) * (0.52 + grazing);
    slope = mix(aggregate * (0.75 - wet * 0.42), (variation.gb - 0.5) * 0.029, pool);
  } else if (mat == ${m.glass}) {
    vec4 stain = texture(matNoise, face * vec2(0.52, 0.13));
    float mirror = 1.0;
    if (!moving && extent.x >= 0.6 && extent.y >= 1.3 && abs(localNormal.y) < 0.4) {
      vec3 ray = -vec3(dot(view, tangent), dot(view, bitangent), ndv);
      color = matWindow(color, point, extent, origin, ray, emission, mirror);
    } else {
      float film = 0.5 + 0.5 * cos(ndv * 8.0);
      color += vec3(0.04, film * 0.10, 0.115) * (1.0 - ndv);
    }
    color *= 0.95 + 0.10 * stain.r;
    roughness = 0.13 + 0.05 * stain.r;
    reflectivity = (0.18 + 0.42 * grazing) * mirror;
    slope = (stain.gb - 0.5) * 0.003 + clamp(point / extent, -0.5, 0.5) * 0.006;
  } else if (mat == ${m.water}) {
    // Independent wave trains share world coordinates, including between
    // separate pieces of the advancing wall of water.
    vec2 uv = vec2(pos.x, -pos.z + 0.53 * pos.y);
    vec4 swell = texture(matNoise, uv * vec2(0.043, 0.086) + uTime * vec2(-0.027, 0.048));
    vec4 chop = texture(matNoise, uv * vec2(0.13, 0.21) + uTime * vec2(0.032, 0.106) + 0.093 * swell.r);
    vec4 ripple = texture(matNoise, uv * vec2(0.34, 0.68) + uTime * vec2(-0.115, 0.141));
    float crest = 0.57 * swell.r + 0.32 * chop.r + 0.11 * ripple.r;
    float foam = smoothstep(0.687, 0.768, crest) * (0.36 + ripple.r);
    color *= vec3(0.91, 0.89, 0.88) * (0.72 + 0.57 * crest);
    slope = (swell.gb - 0.5) * 0.49 + (chop.gb - 0.5) * 0.28 + (ripple.gb - 0.5) * 0.15;
    float steep = 1.0 - smoothstep(0.63, 0.99, abs(normal.y));
    float lip = smoothstep(1.38, 3.48, pos.y) * (1.0 - smoothstep(4.5, 6.0, pos.y));
    float breaking = max(steep, lip);
    if (breaking > 0.0) {
      // Fold the current along the crest. Overlapping ridges trace streaks
      // of bubbles down the face, independent of the wave mesh resolution.
      vec2 bank = pos.xy + vec2(0.08, -0.22) * pos.z;
      vec4 curl = texture(matNoise, bank * vec2(0.138, 0.103) + uTime * vec2(0.008, 0.41));
      vec4 eddy = texture(matNoise, bank * vec2(0.49, 0.33) + curl.r * 0.16 + uTime * vec2(-0.15, 0.72));
      float ridge = 1.0 - smoothstep(0.02, 0.12, abs(curl.r + 0.46 * eddy.r - 0.73));
      float spray = 0.54 * curl.r + 0.28 * eddy.r + 0.18 * ripple.r;
      float bubbles = smoothstep(0.51, 0.67, spray + lip * 0.12 + ridge * 0.066);
      foam = max(foam, breaking * (0.20 + 0.80 * bubbles) * (0.73 + 0.54 * ripple.r));
      vec3 surge = mix(vec3(0.015, 0.29, 0.36), vec3(0.14, 0.69, 0.63), curl.r);
      color = mix(color, surge, breaking);
      slope += ((curl.gb + eddy.gb) - 1.0) * (0.58 * breaking);
    }
    foam = clamp(foam, 0.0, 1.0);
    color = mix(color, vec3(0.83, 0.98, 0.95), foam);
    roughness = 0.14 + 0.51 * foam;
    reflectivity = (0.23 + 0.73 * grazing) * (1.0 - foam) * (1.0 - 0.62 * breaking);
    emission = 0.069 + 0.24 * foam;
  } else if (mat == ${m.brick} || mat == ${m.concrete} || mat == ${m.stone}
             || mat == ${m.sidewalk} || mat == ${m.tile} || mat == ${m.roof}) {
    vec2 p = moving ? face : matProject(pos, normal) * repeatScale;
    vec4 dirt = texture(matNoise, p * vec2(0.145, 0.055));
    float damp = (1.0 - smoothstep(0.12, 1.72, pos.y)) * (0.21 - 0.17 * dirt.r);
    roughness = 0.79;
    if (mat == ${m.brick}) {
      vec2 uv = p * vec2(0.383, -0.374);
      vec3 brick = texture(matBrick, uv).rgb;
      float lime = smoothstep(0.735, 0.80, brick.g + 0.10 * (brick.b - brick.r));
      color *= brick / vec3(0.628, 0.516, 0.441);
      color = mix(color, vec3(0.70, 0.65, 0.59), 0.70 * lime);
      slope = (texture(matBrickNormal, uv).rg - 0.5) * 1.75;
    } else {
      vec2 uv = p * vec2(0.422, -0.422);
      float plaster = texture(matConcrete, uv).g;
      slope = (texture(matConcreteNormal, uv).rg - 0.5) * 1.87;
      color *= 1.0 + (plaster - 0.51) * (mat == ${m.concrete} ? 1.66 : 1.11);
      if (mat == ${m.sidewalk} || mat == ${m.tile}) {
        vec2 block = mat == ${m.tile} ? vec2(0.44) : vec2(1.25);
        float grout = matJoint(p, block, 0.008);
        color *= (0.93 + 0.14 * matHash(floor(p / block))) * (1.0 - 0.42 * grout);
        float wet = smoothstep(0.45, 0.66, dirt.r) * (1.0 - grout);
        roughness -= wet * 0.44;
        reflectivity = wet * (0.045 + 0.17 * grazing);
      } else if (mat == ${m.stone} && extent.x > 1.0 && extent.y > 0.55) {
        p.x += mod(floor(p.y / 0.42), 2.0) * 0.475;
        color *= 1.0 - 0.25 * matJoint(p, vec2(0.95, 0.42), 0.007);
      } else if (mat == ${m.roof}) {
        color *= 0.94 + 0.12 * dirt.a - 0.22 * matJoint(p, vec2(1.1, 4.4), 0.012);
      }
    }
    color *= 0.89 + 0.22 * dirt.r - damp;
  } else if (mat == ${m.metal} || mat == ${m.paint}) {
    bool steel = mat == ${m.metal};
    vec4 wear = texture(matNoise, face * vec2(0.47, 2.4));
    float rim = (1.0 - smoothstep(0.0, 0.014, min(edge.x, edge.y))) * smoothstep(0.35, 0.76, wear.r);
    color *= 1.0 + (wear.r - 0.5) * (steel ? 0.23 : 0.09);
    color = mix(color, vec3(0.8, 0.79, 0.76), rim * (steel ? 0.18 : 0.085));
    if (max(extent.x, extent.y) < 0.60) {
      vec4 scuff = texture(matNoise, face * 4.65);
      float dirt = smoothstep(0.63, 0.85, scuff.r + 0.11 * (scuff.a - 0.5));
      color *= 1.0 - 0.14 * dirt;
      color = mix(color, vec3(0.65, 0.64, 0.59), 0.52 * rim * dirt);
    }
    metallic = steel ? 0.77 : 0.10;
    roughness = (steel ? 0.39 : 0.28) + (wear.r - 0.5) * 0.24;
    reflectivity = (steel ? 0.062 : 0.026) + 0.15 * grazing;
    slope = (wear.gb - 0.5) * (steel ? 0.087 : 0.026);
  } else if (mat == ${m.fabric}) {
    vec2 weave = face * 1570.8;
    vec2 threads = cos(weave) * (1.0 - smoothstep(vec2(0.48), vec2(2.16), fwidth(weave)));
    vec4 fiber = texture(matNoise, face * 2.8);
    float salt = smoothstep(0.63, 0.79, fiber.r + 0.19 * (fiber.a - 0.5));
    color *= 0.86 + 0.26 * fiber.r + 0.065 * (threads.x + threads.y) - 0.16 * salt;
    color += vec3(0.08, 0.10, 0.13) * grazing;
    slope = threads * 0.072 + (fiber.gb - 0.5) * 0.17;
    roughness = 0.70;
  } else if (mat == ${m.wood}) {
    if (extent.y > extent.x) face = face.yx;
    vec4 knots = texture(matNoise, face * vec2(0.29, 1.94));
    float grain = sin(face.y * 204.0 + knots.r * 12.0) * (1.0 - smoothstep(0.004, 0.016, fwidth(face.y)));
    color *= 0.77 + 0.44 * knots.r + 0.083 * grain;
    slope = (knots.gb - 0.5) * 0.18;
  } else if (mat == ${m.leaves}) {
    vec4 cluster = texture(matNoise, face * 0.76);
    vec2 wind = vec2(0.008, 0.004) * sin(2.2 * uTime + dot(pos.xz, vec2(1.8, 1.94)));
    vec3 leaves = texture(matCanopy, face * 0.61 + wind + 0.065 * cluster.r).rgb;
    color *= vec3(0.81, 0.89, 0.86) * (0.54 + 0.73 * cluster.r + 0.11 * localNormal.y);
    color *= 0.27 + 1.36 * leaves.b;
    slope = (leaves.rg - 0.5) * 1.95 + (cluster.gb - 0.5) * 0.62;
    roughness = 0.85;
    emission = 0.08;
  } else {
    vec4 grit = texture(matNoise, face * 1.7);
    float strength = mat == ${m.rubber} ? 0.19 : 0.48;
    color *= 1.0 + (grit.r + 0.5 * grit.a - 0.75) * strength;
    slope = (grit.gb - 0.5) * strength;
    roughness = 0.83;
  }
  normal = normalize(normal + tangent * slope.x + bitangent * slope.y);
#endif
  if (damage > 0.015) {
    // Keep fractures continuous across neighboring faces until they detach.
    // The map stores fissures, chipped material and glass cracks separately.
    vec2 p = moving ? point : matProject(pos, axis);
    vec3 scar = texture(matFracture, p * 0.218).rgb;
    float stress = smoothstep(0.015, 0.91, damage);
    if (mat == ${m.glass}) {
      float crack = smoothstep(0.028, 0.74, scar.b) * (0.22 + 0.78 * stress);
      color = mix(color * (1.0 - 0.25 * stress), vec3(0.82, 0.96, 1.0), crack);
      reflectivity *= 1.0 - 0.89 * crack;
      roughness += 0.35 * crack;
      emission = mix(emission, 0.27, crack);
    } else {
      bool paint = mat == ${m.metal} || mat == ${m.paint};
      float rim = 1.0 - smoothstep(0.0, 0.11, min(edge.x, edge.y));
      float soot = smoothstep(0.24, 0.84, scar.g + 0.22 * rim) * stress;
      float chip = smoothstep(0.77, 0.96, scar.g + 0.17 * rim) * stress;
      float crack = smoothstep(0.09, 0.89, scar.r) * (0.26 + 0.74 * stress);
      color *= 1.0 - 0.43 * soot;
      color = mix(color, vec3(0.62, 0.55, 0.47), chip * (paint ? 0.71 : 0.53));
      color *= 1.0 - (paint ? 0.30 : 0.78) * crack;
      metallic *= 1.0 - 0.75 * soot;
      roughness = mix(roughness, 0.91, soot);
    }
  }
  return clamp(color, 0.0, 1.0);
}
`
