// Thin rings round whatever is chosen or pointed at, and the reach of a building. They lie on the slope they cross.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://world/drape.gdshaderinc"
uniform float backtime = 0.;
// Own, led by the deputy or a friend, foe, pointed at: own and foe, reach.
const vec4 INK[6] = {vec4(.37,1.42,.35,.84), vec4(.37,1.42,.35,.84), vec4(2.2,.35,.25,.84),
 vec4(.8,1.2,.8,.45), vec4(1.6,.7,.6,.45), vec4(1.08,.65,.22,.62)};
varying flat int kind;
varying float turn;
void vertex() {
 vec4 d = INSTANCE_CUSTOM;
 kind = int(d.z + .5);
 turn = UV.x;
 vec3 centre = MODEL_MATRIX[3].xyz + MODEL_MATRIX[0].xyz * backtime;
 float dot_size = pixel_at(distance(CAMERA_POSITION_WORLD, centre), PROJECTION_MATRIX[1][1], VIEWPORT_SIZE.y);
 // The band is 8 % of the radius and at least a pixel and a half. A reach ends exactly where it says.
 vec2 half_band = kind == 5 ? vec2(max(.029, dot_size * .75)) : max(d.xy * .04, vec2(dot_size * .75));
 vec2 size = kind == 5 ? d.xy - half_band : d.xy;
 vec2 p = centre.xz + VERTEX.xz * (size + half_band * (UV.y * 2. - 1.));
 vec3 foot = vec3(p.x, elevation(p) + d.w + (kind == 5 ? .095 : .07), p.y);
 // Coarse ground triangles rise a little above the smooth field far away.
 foot += normalize(CAMERA_POSITION_WORLD - foot) * dot_size * 1.5;
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(foot, 1.);
}
void fragment() {
 if (kind == 1 && (int(turn * 48.) & 1) == 1) discard;
 ALBEDO = INK[kind].rgb;
 ALPHA = INK[kind].a;
}
