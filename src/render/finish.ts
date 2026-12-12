import { skyGLSL } from '../materials'
import { cameraGLSL, lightingGLSL } from './lighting'
import { materials as m } from './materialIds'

export const screenVS = `
out vec2 vUV;
void main() {
  vUV = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vUV*2.-1.,0.,1.);
}
`

const screenFS = `
in vec2 vUV;
uniform sampler2D uColor;
out vec4 fragColor;
float luma(vec3 x) { return dot(x,vec3(.2126,.7152,.0722)); }
`

export const compositeFS = cameraGLSL + screenFS + skyGLSL + `
uniform highp sampler2D uDepth;
uniform sampler2D uSurface;
#ifdef SMALL
${lightingGLSL}
#endif

vec3 unpackNormal(vec2 enc) {
  vec2 p = enc*2. - 1.;
  vec3 n = vec3(p, 1.-abs(p.x)-abs(p.y));
  n.xy -= mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy)) * max(-n.z,0.);
  return normalize(n);
}

float depthAt(vec2 uv) { return linearDepth(texture(uDepth,uv).r); }

// Feather the sun across a nearby silhouette only when some of the solar
// disc is visible. This keeps the interior of a building free of lens haze.
vec3 sunSpill(vec3 direction) {
  float angle = 1.-dot(direction,uSun);
  float ahead = dot(uSun,uForward);
  if (angle > .065 || ahead < .08) return vec3(0.);
  vec2 slope = .5/(uHalf*ahead);
  vec2 sun = .5 + vec2(dot(uRight,uSun),dot(uUp,uSun))*slope;
  if (any(greaterThan(abs(sun-.5),vec2(.5)))) return vec3(0.);
  float exposed = 0.;
  for (int i=-1; i<=1; ++i) {
    for (int j=-1; j<=1; ++j) {
      exposed += step(.9999999,texture(uDepth,sun+.009*slope*vec2(i,j)).r);
    }
  }
  float rim = .064*exp(-angle*191.) + .013*exp(-angle*45.);
  return vec3(1.,.61,.29)*rim*(exposed/9.);
}

// Spiral taps in view space. A distance limit stops foreground silhouettes
// from darkening an unrelated surface across the street.
float occlusion(vec3 p, float depth, vec3 n, float random) {
  float radius = clamp(depth*.115,.08,1.3);
  float projected = min(52., .5*radius/(depth*uHalf.y*uPixel.y));
  float angle = 6.283185 * random;
  vec2 axis = vec2(cos(angle),sin(angle));
  float sum = 0.;
  const mat2 turn = mat2(-.73737,.67549,-.67549,-.73737);
  #ifdef SMALL
    const int taps = 6;
  #else
    const int taps = 10;
  #endif
  for (int i=0; i<taps; ++i) {
    float t = (float(i)+random)/float(taps);
    vec2 d = round(axis * (1.4 + t*t*projected)) * uPixel;
    vec2 uv = vUV + d;
    vec3 delta = eyeRay(uv) * depthAt(uv) - p;
    float len2 = dot(delta,delta) + .00001;
    float face = max(0., dot(delta,n)*inversesqrt(len2) - .095);
    sum += face * max(0.,1. - len2/(radius*radius));
    axis = turn * axis;
  }
  return 1. - min(.68, sum*(3.25/float(taps))) * (1.-smoothstep(70.,165.,depth));
}

// Trace towards a reflected surface in camera space. At a screen edge or a
// depth discontinuity, fall back to the same sky dome used for the horizon.
vec3 reflected(vec3 p, vec3 ray, float rough, float random) {
  vec3 fallback = matAmbient(ray);
  vec3 axis = vec3(dot(ray,uRight),dot(ray,uUp),dot(ray,uForward));
  vec3 origin = vec3(dot(p,uRight),dot(p,uUp),dot(p,uForward));
  float jump = max(.13,.027*origin.z);
  float dist = jump * (.965+.07*random);
  float last = .0;
  vec2 scale = .5/uHalf;
  #ifdef SMALL
    const int steps = 9;
    const float growth = 1.68;
  #else
    const int steps = 15;
    const float growth = 1.38;
  #endif
  for (int i=0; i<steps; ++i) {
    vec3 test = origin + axis*dist;
    vec2 uv = .5 + scale * test.xy / test.z;
    if (test.z < .1 || any(greaterThan(abs(uv-.5),vec2(.499)))) break;
    float behind = test.z-depthAt(uv);
    if (behind > .012 && behind < .24 + jump) {
      float hi = dist, lo = last;
      for (int j=0; j<5; ++j) {
        float mid = (hi+lo)*.5;
        test = origin + axis*mid;
        vec2 trial = .5 + scale*test.xy/test.z;
        if (test.z > depthAt(trial)) { hi = mid; uv = trial; }
        else lo = mid;
      }
      vec2 edge = smoothstep(vec2(0.),vec2(.065),.5-abs(uv-.5));
      float coverage = edge.x * edge.y * (1.-smoothstep(.15,.83,rough));
      coverage *= smoothstep(.08,.38,hi);
      float error = abs(origin.z + axis.z*hi - depthAt(uv));
      coverage *= 1.-smoothstep(.07,.24+.018*test.z,error);
      vec3 targetNormal = unpackNormal(texture(uSurface,uv).xy);
      coverage *= smoothstep(.03,.31,dot(-ray,targetNormal));
      vec3 color = texture(uColor,uv).rgb;
      #ifdef SMALL
      color *= .48 + texture(uColor,uv).a;
      #endif
      return mix(fallback,min(color,vec3(4.)),coverage);
    }
    last = dist;
    jump *= growth;
    dist += jump;
  }
  return fallback;
}

void main() {
  float d = texture(uDepth,vUV).r;
  vec3 ray = eyeRay(vUV), direction = normalize(ray);
  if (d >= 1.) {
    fragColor = vec4(sky(direction),1.);
    return;
  }
  float depth = linearDepth(d);
  vec3 p = ray * depth;
  vec4 sampleColor = texture(uColor,vUV);
  vec3 color = sampleColor.rgb;
  vec4 surfaceData = texture(uSurface,vUV);
  vec3 n = unpackNormal(surfaceData.xy);
  #ifdef SMALL
  float rough = fract(2.*surfaceData.w);
  color = illuminate(p+uEye,n,n,-direction,color,${m.plain},rough,0.,sampleColor.a,surfaceData.z);
  #endif
  float random = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if (surfaceData.z > .025) {
    vec3 bounce = reflect(direction,n);
    vec3 refl = surfaceData.w >= .5 ?
      reflected(p,bounce,2.*surfaceData.w-1.,random) : matAmbient(bounce);
    color = mix(color,refl,surfaceData.z);
  }
  color *= occlusion(p,depth,n,random);
  #ifndef SMALL
  color += sunSpill(direction);
  #endif
  fragColor = vec4(color,1.);
}
`

export const bloomFS = cameraGLSL + screenFS + `
vec3 bright(vec2 offset) {
  vec3 c = texture(uColor, vUV + offset*uPixel).rgb;
  return min(c,vec3(8.)) * smoothstep(.58,2.,luma(c));
}
void main() {
  vec3 light = bright(vec2(-1.,1.)) + bright(vec2(1.,1.))
             + bright(vec2(1.,-1.)) + bright(vec2(-1.,-1.));
  fragColor = vec4(.25*light,1.);
}
`

export const blurFS = screenFS + `
uniform vec2 uAxis;
void main() {
  vec3 sum = .2 * texture(uColor,vUV).rgb;
  sum += .27*(texture(uColor,vUV-1.4*uAxis).rgb + texture(uColor,vUV+1.4*uAxis).rgb);
  sum += .11*(texture(uColor,vUV-3.3*uAxis).rgb + texture(uColor,vUV+3.3*uAxis).rgb);
  sum += .02*(texture(uColor,vUV-5.2*uAxis).rgb + texture(uColor,vUV+5.2*uAxis).rgb);
  fragColor = vec4(sum,1.);
}
`

export const finishFS = cameraGLSL + screenFS + `
uniform sampler2D uBloom;
float luminance(vec2 shift) {
  return sqrt(luma(texture(uColor,vUV+shift*uPixel).rgb));
}

// Follow the local edge, then reject samples beyond the adjacent luma range.
vec3 antialias() {
  vec3 center = texture(uColor,vUV).rgb;
  float m = sqrt(luma(center));
  float nw = luminance(vec2(-1.,1.)), ne = luminance(vec2(1.,1.));
  float sw = luminance(vec2(-1.,-1.)), se = luminance(vec2(1.,-1.));
  float low = min(m,min(min(nw,ne),min(sw,se)));
  float high = max(m,max(max(nw,ne),max(sw,se)));
  if (high-low < max(.025,.11*high)) return center;
  vec2 dir = vec2(sw+se-nw-ne,sw+nw-se-ne);
  float bias = max(.009,(nw+ne+sw+se)*.033);
  float inv = 1./(min(abs(dir.x),abs(dir.y))+bias);
  dir = clamp(dir * inv,vec2(-7.),vec2(7.))*uPixel;
  vec3 a = .5*(texture(uColor,vUV-dir/6.).rgb + texture(uColor,vUV+dir/6.).rgb);
  vec3 b = .5*a + .25*(texture(uColor,vUV-dir*.5).rgb + texture(uColor,vUV+dir*.5).rgb);
  float l = sqrt(luma(b));
  return mix(center, l < low || l > high ? a : b, .85);
}

void main() {
  vec3 x = antialias() + .155*texture(uBloom,vUV).rgb;
  vec2 edge = 2.*vUV-1.;
  x *= 1. - .135 * smoothstep(.24,1.88,dot(edge,edge));
  // A soft film shoulder with a cool toe, keeping bright spray and sky detail.
  x = max(x,vec3(0.));
  x = (x*(1.82*x+.145))/(x*(1.74*x+.87)+.176);
  x = mix(vec3(luma(x)),x,1.08);
  x += vec3(.001,.002,.005) * (1.-clamp(x,0.,1.));
  x = pow(max(x,vec3(.0)),vec3(1./2.2));
  float dither = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  fragColor = vec4(x + (dither-.5)/255.,1.);
}
`
