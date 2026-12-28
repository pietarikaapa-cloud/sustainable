// Shader changes shared by every lit material in the game.
// Import this before any material is compiled. It patches three's chunks once, so props, people and
// station objects all get the same sun, two-level shadows, drifting cloud shadow and rain wetness.
import * as THREE from 'three';

export const shared = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector4(1, 0, 0.3, 0) }, // dir x, dir z, strength 0..1, gust phase
  uWet: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uPlayer: { value: new THREE.Vector3() },
};

const C = THREE.ShaderChunk;
let done = false;
export function patchChunks() {
  if (done) return; done = true;
  // Light 0 is the sun with a near shadow map that follows the camera. Light 1 is black and only owns the
  // island-wide shadow map; its colour carries the cloud shadow offset and its shadow intensity the wetness.
  const a = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const b = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < 0) throw new Error('three.js light chunk has changed');
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, a) + /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
{
  DirectionalLight directionalLight = directionalLights[ 0 ];
  getDirectionalLightInfo( directionalLight, directLight );
  float sunVis = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if ( receiveShadow ) {
    vec3 sc = vDirectionalShadowCoord[ 0 ].xyz;
    float se = max( abs( sc.x - .5 ), abs( sc.y - .5 ) ) * 2.0;
    float sw = smoothstep( .80, .97, se );
    DirectionalLightShadow s0 = directionalLightShadows[ 0 ];
    DirectionalLightShadow s1 = directionalLightShadows[ 1 ];
    float n0 = 1.0, n1 = 1.0;
    if ( sw < 1.0 ) n0 = getShadow( directionalShadowMap[ 0 ], s0.shadowMapSize, 1.0, s0.shadowBias, s0.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    if ( sw > 0.0 ) n1 = getShadow( directionalShadowMap[ 1 ], s1.shadowMapSize, 1.0, s1.shadowBias, s1.shadowRadius, vDirectionalShadowCoord[ 1 ] );
    sunVis = mix( n0, n1, sw );
  }
  #endif
  #if NUM_DIR_LIGHTS > 1
  {
    vec3 cp = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
    vec3 cs = directionalLights[ 1 ].color;
    vec2 q = cp.xz * .011 + cs.xy;
    vec2 i0 = floor( q ), f0 = fract( q ); f0 = f0 * f0 * ( 3. - 2. * f0 );
    #define CH( v ) fract( sin( dot( mod( v, 289. ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 )
    float cn = mix( mix( CH( i0 ), CH( i0 + vec2( 1., 0. ) ), f0.x ), mix( CH( i0 + vec2( 0., 1. ) ), CH( i0 + vec2( 1., 1. ) ), f0.x ), f0.y );
    sunVis *= 1.0 - cs.z * smoothstep( .42, .72, cn );
  }
  #endif
  directLight.color *= sunVis;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #ifdef USE_LEAF_LIGHT
  {
    float back = saturate( dot( -geometryNormal, directLight.direction ) ) * .55 + pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 5. ) * .9;
    reflectedLight.directDiffuse += directLight.color * back * diffuseColor.rgb * vec3( .95, 1.12, .42 ) * RECIPROCAL_PI;
  }
  #endif
  #ifdef FACE_FILL
  { // Light thrown back from sunlit ground on the camera's side, so faces against a low sun stay readable. It follows the sun's own
    // colour and strength: strongest early and late, slight at noon, none under cloud or after sunset.
    float el = transformNormalByInverseViewMatrix( directLight.direction, viewMatrix ).y;
    float against = smoothstep( -.3, .8, dot( -geometryViewDir, directLight.direction ) );
    float wrap = .35 + .65 * saturate( dot( geometryNormal, geometryViewDir ) * .8 + .2 );
    float amt = mix( .15, .02, smoothstep( .15, .8, el ) ) * ( .3 + .7 * against ) * wrap * ( 1. - smoothstep( 16., 34., length( geometryPosition ) ) );
    reflectedLight.indirectDiffuse += directionalLights[ 0 ].color * vec3( 1.05, 1., .92 ) * amt * diffuseColor.rgb;
  }
  #endif
}
#endif

` + C.lights_fragment_begin.slice(b);

  // People also get a little more sky light than their surroundings, which mostly shows under cloud.
  C.aomap_fragment = '#ifdef FACE_FILL\n  reflectedLight.indirectDiffuse *= 1.35;\n#endif\n' + C.aomap_fragment;
  // Rain: darker, glossier surfaces, more on faces that point at the sky.
  C.lights_physical_fragment = /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && !defined( NO_WET )
{
  float wetAmt = directionalLightShadows[ 1 ].shadowIntensity;
  if ( wetAmt > .001 ) {
    float upF = saturate( transformNormalByInverseViewMatrix( normal, viewMatrix ).y * .75 + .35 ) * wetAmt;
    float por = saturate( ( roughnessFactor - .35 ) * 1.7 ) * ( 1. - metalnessFactor );
    diffuseColor.rgb *= mix( 1., .58, upF * por );
    roughnessFactor = mix( roughnessFactor, max( .16, roughnessFactor * .42 ), upF );
  }
}
#endif
` + C.lights_physical_fragment;
}

export const glslNoise = /* glsl */`
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float fbm2( vec2 p ) { return vnoise( p ) * .55 + vnoise( p * 2.07 + 7.3 ) * .28 + vnoise( p * 4.31 + 1.7 ) * .17; }`;

// Large-scale colour drift used by both the ground and the grass blades, so they always match.
export const glslMacro = /* glsl */`
vec3 grassTint( vec2 p ) { float a = fbm2( p * .035 ), b = fbm2( p * .16 + 9. );
  vec3 g = mix( vec3( .235, .335, .105 ), vec3( .43, .43, .18 ), smoothstep( .32, .72, a * .75 + b * .3 ) );
  return mix( g, vec3( .19, .27, .085 ), smoothstep( .55, .8, b ) * .55 ); }`;

export const glslWind = /* glsl */`
uniform float uTime; uniform vec4 uWind; uniform vec3 uPlayer;
vec3 windBend( vec3 wp, float amt, float phase ) {
  vec2 d = uWind.xy; float s = uWind.z;
  float g = sin( dot( wp.xz, d ) * .16 - uTime * ( 1.1 + s * 1.7 ) + phase ) * .5 + .5;
  float g2 = sin( dot( wp.xz, d.yx ) * .37 - uTime * 2.3 + phase * 2. );
  float fl = sin( uTime * ( 5. + s * 6. ) + phase * 17. + wp.x * 2.1 + wp.z * 1.7 );
  float k = amt * ( .12 + s ) * ( .45 + .75 * g * g + .16 * g2 );
  return vec3( d.x * k, -k * k * .35, d.y * k ) + vec3( fl, fl * .4, -fl ) * amt * ( .012 + .035 * s ); }`;

// Adds wind sway to an instanced or plain foliage material. Vertex data (ao, bend, phase) sits in the `aData` attribute.
export function foliageMaterial(mat, { leaf = true, sway = 1 } = {}) {
  mat.defines = { ...(mat.defines || {}) };
  if (leaf) mat.defines.USE_LEAF_LIGHT = '';
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    prev && prev.call(mat, s, r);
    Object.assign(s.uniforms, { uTime: shared.uTime, uWind: shared.uWind, uPlayer: shared.uPlayer });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aData; varying vec4 vData; varying float vTint;
${glslWind}`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vData = aData;
#ifdef USE_INSTANCING
  vec3 ip = instanceMatrix[3].xyz; mat3 iM = mat3( instanceMatrix ); float isc = length( iM[1] );
  vec3 wp0 = ip + iM * position; vec3 wb = windBend( ip, aData.y * ${sway.toFixed(3)}, ip.x * .7 + ip.z * .9 ) + ${leaf ? 'vec3( sin( uTime * 3.1 + aData.z * 40. ), cos( uTime * 2.7 + aData.z * 31. ), sin( uTime * 2.2 + aData.z * 23. ) ) * ( .012 + .045 * uWind.z )' : 'vec3( 0. )'};
  transformed += ( transpose( iM ) * wb ) / ( isc * isc );
  vTint = fract( ip.x * .713 + ip.z * .377 );
#else
  vTint = .5;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vData; varying float vTint;')
      .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= vData.x${leaf ? ' * mix( vec3( 1.75, 1.95, 1.55 ), vec3( 2.35, 2.2, 1.6 ), vTint )' : ''};`);
    if (leaf) s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <alphatest_fragment>', `
#ifdef USE_ALPHATEST
  { // keep coverage as mips shrink, then sharpen the edge for alpha to coverage
    vec2 ts = vec2( textureSize( map, 0 ) ) * vMapUv; vec2 dx = dFdx( ts ), dy = dFdy( ts );
    float lod = max( 0., .5 * log2( max( dot( dx, dx ), dot( dy, dy ) ) ) );
    diffuseColor.a *= 1. + lod * .22;
    #ifdef A2C
      diffuseColor.a = saturate( ( diffuseColor.a - alphaTest ) / max( fwidth( diffuseColor.a ), .0001 ) + .5 );
      if ( diffuseColor.a <= 0. ) discard;
    #else
      if ( diffuseColor.a < alphaTest ) discard; diffuseColor.a = 1.;
    #endif
  }
#endif`);
  };
  mat.customProgramCacheKey = () => 'foliage' + leaf + sway;
  return mat;
}
