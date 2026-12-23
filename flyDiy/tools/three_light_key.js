'use strict';
// THE LIGHT-FREE PROGRAM KEY (FORK-LIGHTS lever B, 23 Dec 2026). three keys EVERY program on the scene's light counts
// (getParameters: numDirLights, numPointLights, numSpotLights, ... - getProgramCacheKeyParameters), even a program whose
// text reads none of them: a sky dome, a cloud deck, a sprite, a label, a basic quad compiled in the shed (1 dir, 5 spot)
// and again in the world (1 dir, 1 hemi) linked the SAME text twice (* World - water's 3080 visit-1 log: 76 of 78
// same-text re-links differed only in those fields; the sky / clouds / dome 23.1 s at rollout:craft, its garage twin
// linked in 0.97 s).
//
// The patch, in WebGLRenderer.getProgram, after the material's onBeforeCompile (its final text) and before the program is
// acquired: when the material does not need lights (three's own materialNeedsLights) and neither shader's text - its
// includes resolved, as WebGLProgram resolves them - names a light-count macro (the twelve replaceLightNums substitutes:
// NUM_{SUN,DIR,SPOT,RECT_AREA,POINT,HEMI}_LIGHT...), those twelve counts are zeroed and the key is computed again. The
// counts reach the program's text ONLY through replaceLightNums (three.module.js, WebGLProgram), so a text that names
// none of the macros is the same text whatever the counts: the program it shares is byte for byte the one it would have
// linked. Light probes (USE_LIGHT_PROBES in the prefix), shadowMapEnabled / shadowMapType (USE_SHADOWMAP, SHADOWMAP_TYPE_*
// in the prefix) and the clipping planes are NOT touched: they change the text. ONE MORE, for the shed / world pair whose
// world draws no shadow (the HP's preset): when the text names no SHADOWMAP token either (USE_SHADOWMAP, SHADOWMAP_TYPE_*),
// shadowMapEnabled is keyed false - the prefix then omits its two #define lines, which nothing in that text reads: the
// same GLSL, two dead lines fewer. The material's own map of programs keeps the original key (three's early out finds
// it), so nothing else in three changes.
//
// Off switch: renderer.lightFreeKeys = false (the page sets it on ?lightkey=0) - three exactly as shipped.
// GATE LIGHTKEY (tools/_lightkey_check.js) holds it on the real three over the recording GL.
const HELPERS_AFTER = 'function resolveIncludes( string ) {\n\n\treturn string.replace( includePattern, includeReplacer );\n\n}\n';
const HELPERS = [
  '',
  '// Wingsmith (tools/three_light_key.js): does a program\'s text read a light count (the macros replaceLightNums substitutes: 1)',
  '// or a shadow-map define (USE_SHADOWMAP, SHADOWMAP_TYPE_*: 2)?',
  'const _lightNumPattern = /NUM_(SUN|DIR|SPOT|RECT_AREA|POINT|HEMI)_LIGHT/;',
  'const _shadowMapPattern = /SHADOWMAP/;',
  'const _lightTextCache = new Map();',
  'const _lightNumKeys = [ \'numSunLights\', \'numDirLights\', \'numPointLights\', \'numSpotLights\', \'numSpotLightMaps\', \'numRectAreaLights\', \'numHemiLights\', \'numSunLightShadows\', \'numDirLightShadows\', \'numPointLightShadows\', \'numSpotLightShadows\', \'numSpotLightShadowsWithMaps\' ];',
  '',
  'function readsLightNums( string ) {',
  '',
  '\tif ( typeof string !== \'string\' ) return 3;',
  '\tlet reads = _lightTextCache.get( string );',
  '\tif ( reads === undefined ) {',
  '',
  '\t\tconst text = resolveIncludes( string );',
  '\t\treads = ( _lightNumPattern.test( text ) ? 1 : 0 ) | ( _shadowMapPattern.test( text ) ? 2 : 0 );',
  '\t\tif ( _lightTextCache.size > 4096 ) _lightTextCache.clear();',
  '\t\t_lightTextCache.set( string, reads );',
  '',
  '\t}',
  '',
  '\treturn reads;',
  '',
  '}',
  '',
].join('\n');
const KEY_NEEDLE = '\t\t\t\tmaterial.onBeforeCompile( parameters, _this );\n\n\t\t\t\tprogram = programCache.acquireProgram( parameters, programCacheKey );\n';
const KEY_PATCH = [
  '\t\t\t\tmaterial.onBeforeCompile( parameters, _this );',
  '',
  '\t\t\t\t// Wingsmith (tools/three_light_key.js): a program whose final text names no light-count macro is the same text',
  '\t\t\t\t// whatever the counts - it is keyed without them (renderer.lightFreeKeys = false: three as shipped)',
  '\t\t\t\tlet acquireKey = programCacheKey;',
  '',
  '\t\t\t\tconst lightReads = ( _this.lightFreeKeys !== false && materialNeedsLights( material ) !== true && material.isNodeMaterial !== true ) ?',
  '\t\t\t\t\t( readsLightNums( parameters.vertexShader ) | readsLightNums( parameters.fragmentShader ) ) : 1;',
  '',
  '\t\t\t\tif ( ( lightReads & 1 ) === 0 ) {',
  '',
  '\t\t\t\t\tfor ( let i = 0; i < _lightNumKeys.length; i ++ ) parameters[ _lightNumKeys[ i ] ] = 0;',
  '\t\t\t\t\tif ( ( lightReads & 2 ) === 0 ) parameters.shadowMapEnabled = false;',
  '\t\t\t\t\tacquireKey = programCache.getProgramCacheKey( parameters );',
  '',
  '\t\t\t\t}',
  '',
  '\t\t\t\tprogram = programCache.acquireProgram( parameters, acquireKey );',
  '',
].join('\n');
function patchLightKey(source) {
  if (source.includes('readsLightNums') || source.split(HELPERS_AFTER).length !== 2 || source.split(KEY_NEEDLE).length !== 2)
    throw Error('Three getProgram / resolveIncludes changed or light-key patch already applied: review tools/three_light_key.js');
  return source.replace(HELPERS_AFTER, HELPERS_AFTER + HELPERS).replace(KEY_NEEDLE, KEY_PATCH);
}
module.exports = { patchLightKey };
