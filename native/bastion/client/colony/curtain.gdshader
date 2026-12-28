// The torn wall of acid a landing throws up.
shader_type spatial;
render_mode unshaded, cull_disabled, skip_vertex_transform, shadows_disabled, fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
#include "res://colony/acid.gdshaderinc"
uniform float clock;
#include "res://deeds/wall.gdshaderinc"
void fragment() {
 vec3 p = vec3(at.x, at.z * body.w * .55 - clock * 1.1, at.y) + body.z;
 float flow = surge(p * vec3(1.3, .7, 1.3));
 float fine = swell(p * vec3(4.4, 1.5, 4.4));
 float strand = swell(vec3(at.x * 7., at.z * .8 - clock * .6, at.y * 7.));
 if (flow * .5 + fine * .3 + strand * .5 + .3 <= at.z * at.z * 1.5 + body.y * .8 - .12 || body.w <= .05) discard;
 ALBEDO = acid(.45 - body.y * .4, flow * 1.3 + strand * .5, fine, normalize(cross(dFdx(spot), dFdy(spot))), spot, CAMERA_POSITION_WORLD) * (.62 + strand * .3);
}
