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
 own = VERTEX;
 spot = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
 face = normalize(mat3(MODEL_MATRIX) * NORMAL);
 hot = INSTANCE_CUSTOM.x;
}
void fragment() {
 ALBEDO = acid(hot, surge(own * 1.9), swell(own * 4.2), normalize(face), spot, CAMERA_POSITION_WORLD);
}
