// A gob of acid in flight.
shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://colony/acid.gdshaderinc"
varying vec3 own;
varying vec3 spot;
varying vec3 face;
varying flat float hot;
void vertex() {
 // Slime wobbles as it flies and is never a bead.
 float seed = float(INSTANCE_ID) * 3.7;
 VERTEX *= 1. + .2 * swell(VERTEX * vec3(3., 6., 3.) + seed);
 own = VERTEX + seed;
 spot = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
 face = normalize(mat3(MODEL_MATRIX) * NORMAL);
 hot = INSTANCE_CUSTOM.x;
}
void fragment() {
 vec3 n = normalize(face + .5 * vec3(swell(spot * 9.), 0., swell(spot * 9. + 5.)));
 vec3 eye = normalize(CAMERA_POSITION_WORLD - spot);
 // Dark and thick in the body, light only where it is thin, and one wet gleam of the sky.
 float edge = 1. - abs(dot(n, eye));
 float deep = .5 + .5 * swell(spot * vec3(5., 2.5, 5.));
 vec3 slime = mix(vec3(.014, .028, .004), vec3(.12, .19, .014), .5 * hot * deep + .3 * edge);
 float gleam = pow(max(dot(reflect(-eye, n), normalize(vec3(.35, 1., .25))), 0.), 40.);
 ALBEDO = slime + vec3(.42, .48, .34) * gleam * (.3 + .7 * deep);
}
