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
//
// PER MACRO (23 Dec, Livery's census of c8f3ac9be): MeshBasic, LineBasic and Points (11 + 2 + 1, the atmosphere's inject
// among them) still linked twice in the shed's compile, point 1 -> 3 and spot 5 -> 6 (the shed with and without the
// aircraft's lights): their vertex text includes worldpos_vertex, which names NUM_SPOT_LIGHT_COORDS (and USE_SHADOWMAP),
// so the first cut kept all twelve counts. Now each count is kept only when a macro that carries it is named, by the same
// replace chain replaceLightNums runs (in its order: NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS before NUM_SPOT_LIGHT_SHADOWS):
// NUM_SPOT_LIGHT_COORDS carries the spot shadows, the spot maps and the spot shadows with maps (numSpotLightCoords); every
// other macro its one count. The chain is copied here, and the patch refuses a three whose replaceLightNums differs.
const HELPERS_AFTER = 'function resolveIncludes( string ) {\n\n\treturn string.replace( includePattern, includeReplacer );\n\n}\n';
const HELPERS = [
  '',
  '// Wingsmith (tools/three_light_key.js): which light counts reach a program\'s text - the macros replaceLightNums substitutes,',
  '// by its own chain and order (bit i: rule i named), bit 13 a shadow-map define (USE_SHADOWMAP, SHADOWMAP_TYPE_*); -1: all',
  'const _lightNumPattern = /NUM_(SUN|DIR|SPOT|RECT_AREA|POINT|HEMI)_LIGHT/;',
  'const _shadowMapPattern = /SHADOWMAP/;',
  'const _lightTextCache = new Map();',
  'const _lightNumRules = [',
  '\t[ /NUM_SUN_LIGHTS/g, [ \'numSunLights\' ] ],',
  '\t[ /NUM_DIR_LIGHTS/g, [ \'numDirLights\' ] ],',
  '\t[ /NUM_SPOT_LIGHTS/g, [ \'numSpotLights\' ] ],',
  '\t[ /NUM_SPOT_LIGHT_MAPS/g, [ \'numSpotLightMaps\' ] ],',
  '\t[ /NUM_SPOT_LIGHT_COORDS/g, [ \'numSpotLightShadows\', \'numSpotLightMaps\', \'numSpotLightShadowsWithMaps\' ] ],',
  '\t[ /NUM_RECT_AREA_LIGHTS/g, [ \'numRectAreaLights\' ] ],',
  '\t[ /NUM_POINT_LIGHTS/g, [ \'numPointLights\' ] ],',
  '\t[ /NUM_HEMI_LIGHTS/g, [ \'numHemiLights\' ] ],',
  '\t[ /NUM_SUN_LIGHT_SHADOWS/g, [ \'numSunLightShadows\' ] ],',
  '\t[ /NUM_DIR_LIGHT_SHADOWS/g, [ \'numDirLightShadows\' ] ],',
  '\t[ /NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, [ \'numSpotLightShadowsWithMaps\' ] ],',
  '\t[ /NUM_SPOT_LIGHT_SHADOWS/g, [ \'numSpotLightShadows\' ] ],',
  '\t[ /NUM_POINT_LIGHT_SHADOWS/g, [ \'numPointLightShadows\' ] ]',
  '];',
  'const _lightNumKeys = [ \'numSunLights\', \'numDirLights\', \'numPointLights\', \'numSpotLights\', \'numSpotLightMaps\', \'numRectAreaLights\', \'numHemiLights\', \'numSunLightShadows\', \'numDirLightShadows\', \'numPointLightShadows\', \'numSpotLightShadows\', \'numSpotLightShadowsWithMaps\' ];',
  '// per count: the rule bits that carry it into a text',
  'const _lightNumBits = _lightNumKeys.map( k => _lightNumRules.reduce( ( m, r, i ) => r[ 1 ].indexOf( k ) >= 0 ? m | ( 1 << i ) : m, 0 ) );',
  '',
  'function readsLightNums( string ) {',
  '',
  '\tif ( typeof string !== \'string\' ) return - 1;',
  '\tlet reads = _lightTextCache.get( string );',
  '\tif ( reads === undefined ) {',
  '',
  '\t\tlet text = resolveIncludes( string );',
  '\t\treads = _shadowMapPattern.test( text ) ? ( 1 << 13 ) : 0;',
  '\t\tif ( _lightNumPattern.test( text ) ) for ( let i = 0; i < _lightNumRules.length; i ++ ) {',
  '',
  '\t\t\tconst t = text.replace( _lightNumRules[ i ][ 0 ], \'\\u0000\' );',
  '\t\t\tif ( t !== text ) { reads |= 1 << i; text = t; }',
  '',
  '\t\t}',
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
  '\t\t\t\t// Wingsmith (tools/three_light_key.js): a light count no macro of the final text carries leaves the text as it is -',
  '\t\t\t\t// it is keyed without it (renderer.lightFreeKeys = false: three as shipped)',
  '\t\t\t\tlet acquireKey = programCacheKey;',
  '',
  '\t\t\t\tconst lightReads = ( _this.lightFreeKeys !== false && materialNeedsLights( material ) !== true && material.isNodeMaterial !== true ) ?',
  '\t\t\t\t\t( readsLightNums( parameters.vertexShader ) | readsLightNums( parameters.fragmentShader ) ) : - 1;',
  '',
  '\t\t\t\tif ( lightReads !== - 1 ) {',
  '',
  '\t\t\t\t\tfor ( let i = 0; i < _lightNumKeys.length; i ++ ) if ( ( lightReads & _lightNumBits[ i ] ) === 0 ) parameters[ _lightNumKeys[ i ] ] = 0;',
  '\t\t\t\t\tif ( ( lightReads & ( 1 << 13 ) ) === 0 ) parameters.shadowMapEnabled = false;',
  '\t\t\t\t\tacquireKey = programCache.getProgramCacheKey( parameters );',
  '',
  '\t\t\t\t}',
  '',
  '\t\t\t\tprogram = programCache.acquireProgram( parameters, acquireKey );',
  '',
].join('\n');
const REPLACE_CHAIN = [
  'function replaceLightNums( string, parameters ) {',
  '',
  '\tconst numSpotLightCoords = parameters.numSpotLightShadows + parameters.numSpotLightMaps - parameters.numSpotLightShadowsWithMaps;',
  '',
  '\treturn string',
  '\t\t.replace( /NUM_SUN_LIGHTS/g, parameters.numSunLights )',
  '\t\t.replace( /NUM_DIR_LIGHTS/g, parameters.numDirLights )',
  '\t\t.replace( /NUM_SPOT_LIGHTS/g, parameters.numSpotLights )',
  '\t\t.replace( /NUM_SPOT_LIGHT_MAPS/g, parameters.numSpotLightMaps )',
  '\t\t.replace( /NUM_SPOT_LIGHT_COORDS/g, numSpotLightCoords )',
  '\t\t.replace( /NUM_RECT_AREA_LIGHTS/g, parameters.numRectAreaLights )',
  '\t\t.replace( /NUM_POINT_LIGHTS/g, parameters.numPointLights )',
  '\t\t.replace( /NUM_HEMI_LIGHTS/g, parameters.numHemiLights )',
  '\t\t.replace( /NUM_SUN_LIGHT_SHADOWS/g, parameters.numSunLightShadows )',
  '\t\t.replace( /NUM_DIR_LIGHT_SHADOWS/g, parameters.numDirLightShadows )',
  '\t\t.replace( /NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, parameters.numSpotLightShadowsWithMaps )',
  '\t\t.replace( /NUM_SPOT_LIGHT_SHADOWS/g, parameters.numSpotLightShadows )',
  '\t\t.replace( /NUM_POINT_LIGHT_SHADOWS/g, parameters.numPointLightShadows );',
  '',
  '}',
].join('\n');
function patchLightKey(source) {
  if (!source.includes(REPLACE_CHAIN)) throw Error('Three replaceLightNums changed: the light-key patch copies its chain - review tools/three_light_key.js');
  if (source.includes('readsLightNums') || source.split(HELPERS_AFTER).length !== 2 || source.split(KEY_NEEDLE).length !== 2)
    throw Error('Three getProgram / resolveIncludes changed or light-key patch already applied: review tools/three_light_key.js');
  return source.replace(HELPERS_AFTER, HELPERS_AFTER + HELPERS).replace(KEY_NEEDLE, KEY_PATCH);
}
module.exports = { patchLightKey, REPLACE_CHAIN };
