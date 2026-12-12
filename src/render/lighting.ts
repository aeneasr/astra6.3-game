import { surfaceGLSL } from '../materials'
import { labelGLSL } from './labels'
import { materials as m } from './materialIds'
import { FAR, NEAR, SKY_RADIUS } from './view'

export const cameraGLSL = `
uniform vec3 uSun, uEye, uRight, uUp, uForward;
uniform vec2 uHalf, uPixel;
uniform float uTime;
uniform mat4 uVP;
uniform int uLightCount;
uniform vec4 uLightPos[8], uLightColor[8];

vec3 rgb(float packedColor) {
  uint n = uint(packedColor);
  return vec3(n >> 16u, (n >> 8u) & 255u, n & 255u) / 255.;
}
float linearDepth(float d) {
  return ${NEAR} / (1. - d * (1. - ${NEAR}/${FAR}.));
}
vec3 eyeRay(vec2 uv) {
  vec2 slope = (uv * 2. - 1.) * uHalf;
  return uForward + slope.x*uRight + slope.y*uUp;
}
vec3 hazeColor(vec3 ray) {
  float facing = pow(max(0.,dot(ray,uSun)),6.);
  vec3 air = mix(vec3(.61,.732,.886),vec3(1.21,.946,.692),facing);
  return air * mix(vec3(1.),vec3(.63,.72,.82),smoothstep(9.,42.,uEye.y));
}

vec3 pointLights(vec3 p, vec3 n, vec3 view, vec3 color, vec3 spec, float exponent) {
  vec3 total = vec3(0.);
  for (int i=0; i<uLightCount; i++) {
    vec3 d = uLightPos[i].xyz - p;
    float r = uLightPos[i].w;
    float d2 = dot(d,d), q = d2 / (r*r);
    if (q < 1.) {
      d *= inversesqrt(max(d2, .0001));
      vec3 lamp = uLightColor[i].rgb * uLightColor[i].w * (1.-q)*(1.-q)/(1.+4.*q);
      vec3 response = color;
      #ifndef SMALL
      float phong = pow(max(.0,dot(n,normalize(view+d))),min(exponent,70.));
      response += spec*phong*2.;
      #endif
      total += lamp * (.22+.78*max(0.,dot(n,d))) * response;
    }
  }
  return total;
}
`

// Share the exact position calculation with every shadow pass.
const instance = `
layout(location=0) in vec3 aVertex;
layout(location=1) in vec4 aNormal;
layout(location=2) in vec4 iOrigin;
layout(location=3) in vec4 iQuat;
layout(location=4) in vec4 iSize;
layout(location=5) in vec4 iCoating;
#ifdef SMALL
layout(location=6) in float aGroup;
layout(std140) uniform Instances { vec4 records[1024]; };
#endif
vec4 aOrigin, aQuat, aSize, aCoating;
uniform mat4 uVP;

vec3 rotatePart(vec3 v) {
  return v + 2. * cross(aQuat.xyz, cross(aQuat.xyz, v) + aQuat.w * v);
}
vec3 vertex(out vec3 localPos, out vec3 scale) {
  aOrigin = iOrigin;
  aQuat = iQuat;
  aSize = iSize;
  aCoating = iCoating;
  #ifdef SMALL
  if (aGroup > 0.) {
    int start = 4 * (int(aGroup) - 1);
    aOrigin = records[start];
    aQuat = records[start+1];
    aSize = records[start+2];
    aCoating = records[start+3];
  }
  #endif
  scale = aSize.xyz;
  if (aNormal.w != 0.) scale.y = min(min(scale.x,scale.z),scale.y);
  localPos = aVertex * scale;
  localPos.y += (aSize.y - scale.y) * aNormal.w * .5;
  return rotatePart(localPos) + aOrigin.xyz;
}
`

export const shadowVS = instance + `
void main() {
  vec3 localPos, scale;
  gl_Position = uVP * vec4(vertex(localPos,scale),1.);
}
`

export const sceneVS = instance + `
out vec3 vPos, vLocal, vNormal, vAxis;
flat out vec4 vSize, vOrigin, vCoating;

void main() {
  vec3 scale;
  vPos = vertex(vLocal, scale);
  vAxis = normalize(aNormal.xyz);
  vNormal = normalize(rotatePart(aNormal.xyz / max(scale,vec3(.00001))));
  vOrigin = aOrigin;
  vSize = aSize;
  vCoating = aCoating;
  gl_Position = uVP * vec4(vPos, 1.);
}
`

export const lightingGLSL = `
uniform mat4 uNearLight, uFarLight;
uniform highp sampler2DShadow uNearMap, uFarMap;
uniform mat4 uSkyLight;
uniform highp sampler2D uSkyMap;
uniform vec2 uShadowStep;
// The bilinear comparisons overlap to give soft penumbrae with four reads.
float visibility(highp sampler2DShadow map, vec3 coord) {
  #ifdef SMALL
  return texture(map,coord);
  #else
  vec2 stepSize = .68 / vec2(textureSize(map,0));
  return .25 * (
    texture(map, coord + vec3( stepSize,0.)) +
    texture(map, coord + vec3(-stepSize,0.)) +
    texture(map, coord + vec3( stepSize.x,-stepSize.y,0.)) +
    texture(map, coord + vec3(-stepSize.x, stepSize.y,0.)));
  #endif
}

float sunShadow(vec3 pos, vec3 normal) {
  float cosine = clamp(dot(uSun,normal),0.,1.);
  vec3 bias = 1.94 * normal * sqrt(1.-cosine*cosine) + .43*uSun;
  vec3 uvw = .5 + .5 * (uNearLight * vec4(pos + bias*uShadowStep.x,1.)).xyz;
  float edge = max(abs(uvw.x-.5),abs(uvw.y-.5));
  float closeShadow = 1.;
  if (edge < .498) closeShadow = visibility(uNearMap,uvw);
  if (edge <= .45) return closeShadow;
  vec3 farUVW = .5 + .5 * (uFarLight * vec4(pos + bias*uShadowStep.y,1.)).xyz;
  float end = max(abs(farUVW.x-.5),abs(farUVW.y-.5));
  float distant = mix(visibility(uFarMap,farUVW), 1., smoothstep(.44,.5,end));
  return mix(closeShadow, distant, smoothstep(.45,.498,edge));
}

// A nearby roof or undercarriage blocks skylight even in full shade.
float cover(float y, vec2 uv) {
  float gap = (.5 - texture(uSkyMap,uv).r)*256. - y;
  return smoothstep(.032,.26,gap) * (1.-smoothstep(.6,9.,gap));
}
float skylight(vec3 pos, vec3 normal) {
  vec2 uv = .5 + .5 * (uSkyLight * vec4(pos+normal*.09,1.)).xy;
  float edge = max(abs(uv.x-.5),abs(uv.y-.5));
  if (edge > .49) return 1.;
  #ifdef SMALL
  float amount = .74*cover(pos.y,uv);
  #else
  vec2 stepSize = vec2(.23 / ${2*SKY_RADIUS}.,0.);
  float amount = .24 * cover(pos.y,uv)
    + .19 * (cover(pos.y,uv+stepSize) + cover(pos.y,uv-stepSize)
      + cover(pos.y,uv+stepSize.yx) + cover(pos.y,uv-stepSize.yx));
  #endif
  return 1. - .82 * amount * (1.-smoothstep(.385,.49,edge));
}


vec3 illuminate(vec3 pos, vec3 n, vec3 geom, vec3 view, vec3 color,
                int mat, float rough, float metal, float emission, inout float reflection) {
  float facing = max(dot(n,uSun),0.);
  float shadow = facing > 0. ? sunShadow(pos,geom) : 0.;
  vec3 sun = vec3(1.78,1.44,1.07) * shadow*facing;
  float skyLight = .5+.5*n.y;
  vec3 fill = mix(vec3(.13,.092,.096),vec3(.26,.321,.48),skyLight*skyLight);
  fill += vec3(.16,.196,.24) * max(0.,dot(n,vec3(.735,.607,.30)));
  fill *= .74 + .26*smoothstep(-1.,15.,pos.y);
  vec3 bounce = max(0.,-dot(n,uSun)) * vec3(.048,.038,.034);
  vec3 diffuse = color * (1. - .43*metal);
  float ambient = skylight(pos,geom);
  vec3 light = diffuse * ((fill + bounce)*ambient + sun);
  vec3 halfVector = normalize(uSun+view);
  float nh = max(.0,dot(n,halfVector));
  #ifdef SMALL
  light += pointLights(pos,n,view,color,vec3(0.),0.);
  light += sun * pow(nh,32.) * (1.-rough);
  #else
  float facingEye = max(0.,dot(n,view));
  float gloss = 1.-rough;
  float exponent = 6. + 500. * gloss*gloss*gloss*gloss;
  float highlight = pow(nh, exponent) * (exponent+2.) * .16 * (1.-.65*rough);
  vec3 spec = mix(vec3(.045),color,metal);
  spec += (1.-spec)*pow(1.-max(0.,dot(view,halfVector)),5.);
  light += sun * spec * highlight;
  float rim = pow(1.-facingEye, 3.);
  light += (.24+.76*skyLight) * (.026+.075*metal) * rim * vec3(.7,.82,1.) * ambient;
  if (mat == ${m.leaves}) light += color * vec3(.5,.46,.08) * max(0.,dot(-n,uSun));
  if (mat == ${m.fabric}) light += .15 * rim * mix(color, vec3(.62,.67,.72),.4);
  light += pointLights(pos,n,view,color,spec,exponent);
  #endif
  light += color * emission;

  // The near streets keep their contrast while the horizon picks up sea mist.
  float distanceToEye = distance(uEye,pos);
  float d = max(0.,distanceToEye-12.);
  float mist = 1.-exp(-d*(.00066+.000013*d));
  mist *= 1. - .32*smoothstep(8.,62.,pos.y);
  float horizon = pos.y < -1. ? 370. : 444.;
  mist = mix(mist,1.,smoothstep(horizon-110.,horizon,distanceToEye));
  vec3 fogged = mix(sqrt(light),sqrt(hazeColor(-view)),mist);
  reflection *= (1.-mist)*ambient;
  return fogged*fogged;
}
`

export const sceneFS = cameraGLSL + labelGLSL + surfaceGLSL + `
in vec3 vPos, vLocal, vNormal, vAxis;
flat in vec4 vSize, vOrigin, vCoating;
layout(location=0) out vec4 oRadiance;
layout(location=1) out vec4 oSurface;

#ifndef SMALL
${lightingGLSL}
#endif

// Octahedral packing leaves two channels for the reflection pass.
vec2 encodeNormal(vec3 n) {
  n /= abs(n.x)+abs(n.y)+abs(n.z);
  vec2 side = mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy));
  return .5 + .5 * (n.z >= 0. ? n.xy : (1. - abs(n.yx)) * side);
}

void main() {
  int mat = int(vOrigin.w);
  vec3 color = rgb(vSize.w);
  vec3 view = normalize(uEye - vPos);
  vec3 geom = normalize(vNormal), n = geom;
  float rough, metal, reflection, emission;
  color = surface(mat,color,vPos,vOrigin.xyz,vLocal,normalize(vAxis),vSize.xyz,
                  n,view,vCoating.y,fract(vOrigin.w)*2.,rough,metal,reflection,emission);
  if (vCoating.z >= 0. && vAxis.z > .99) {
    float ink = labelMask(vCoating.z, vLocal.xy/vSize.xy + .5);
    color = mix(color,rgb(vCoating.w),ink);
    reflection *= 1.-.85*ink;
  }
  color *= color;
  n = normalize(n);
  emission += vCoating.x;
  #ifdef SMALL
  // Defer lighting until depth has rejected all hidden triangles.
  oRadiance = vec4(color*(1.-.43*metal),emission);
  #else
  oRadiance = vec4(illuminate(vPos,n,geom,view,color,mat,rough,metal,emission,reflection),1.);
  #endif
  bool mirror = mat == ${m.glass} || mat == ${m.asphalt} || mat == ${m.stripe} || mat == ${m.water};
  oSurface = vec4(encodeNormal(n), reflection, .5*float(mirror) + .49*rough);
}
`
