// The glowing cells under a building in hand.
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://world/drape.gdshaderinc"
uniform float clock = 0.;
varying flat float allowed;
void vertex() {
 allowed = INSTANCE_CUSTOM.x;
 vec2 p = MODEL_MATRIX[3].xz + VERTEX.xz * .98;
 vec3 foot = vec3(p.x, elevation(p) + .06, p.y);
 foot += normalize(CAMERA_POSITION_WORLD - foot) * .06;
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(foot, 1.);
}
void fragment() {
 float edge = min(min(UV.x, 1. - UV.x), min(UV.y, 1. - UV.y));
 float k = .12 + sin(clock * 4.) * .05 + (1. - smoothstep(.035, .075, edge)) * .75;
 ALBEDO = (allowed > .5 ? vec3(.0331,1.,.0578) * 1.5 : vec3(1.,.0176,.0075) * 1.8) * k;
}
