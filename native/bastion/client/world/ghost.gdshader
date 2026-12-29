// Laid over the real model while it is still in hand: green where it may stand, red where it may not.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://rim.gdshaderinc"
uniform float clock = 0.;
uniform vec3 free : source_color = vec3(.2,1.,.267);
uniform vec3 taken : source_color = vec3(1.,.141,.082);
varying flat float allowed;
varying float high;
void vertex() {
 allowed = INSTANCE_CUSTOM.x;
 high = (MODEL_MATRIX * vec4(VERTEX, 1.)).y - MODEL_MATRIX[3].y;
}
void fragment() {
 float rim = rim_light(normalize(NORMAL),normalize(VIEW));
 float scan = smoothstep(.75, 1., sin(high * 9. - clock * 5.));
 ALBEDO = (allowed > .5 ? free * 1.2 : taken * 1.8) * (rim * rim * .75 + .12 + scan * .25);
}
