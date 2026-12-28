// Lines on the ground: the queued way of the chosen, and the dashes to a rally flag.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://world/drape.gdshaderinc"
varying flat float rally;
varying float along;
void vertex() {
 rally = INSTANCE_CUSTOM.x;
 vec2 a = MODEL_MATRIX[3].xz;
 vec2 d = MODEL_MATRIX[0].xz;
 float len = max(length(d), .001);
 vec2 p = a + d * UV.x;
 vec3 foot = vec3(p.x, elevation(p) + .12, p.y);
 float dot_size = pixel_at(distance(CAMERA_POSITION_WORLD, foot), PROJECTION_MATRIX[1][1], VIEWPORT_SIZE.y);
 foot.xz += vec2(-d.y, d.x) / len * (UV.y - .5) * max(.035, dot_size * 1.6);
 foot += normalize(CAMERA_POSITION_WORLD - foot) * dot_size * 1.5;
 along = UV.x * len;
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(foot, 1.);
}
void fragment() {
 if (rally > .5 && mod(along, 1.1) > .6) discard;
 ALBEDO = rally > .5 ? vec3(.5,2.2,.45) : vec3(.45,1.6,.4);
 ALPHA = rally > .5 ? .7 : .55;
}
