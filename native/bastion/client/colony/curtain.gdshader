// The torn wall of acid a landing throws up.
shader_type spatial;
render_mode unshaded, cull_disabled, skip_vertex_transform, shadows_disabled, fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
#include "res://colony/acid.gdshaderinc"
uniform float clock;
#include "res://deeds/wall.gdshaderinc"
void fragment() {
 float flow,fine;
 liquid_noise(flow,fine);
 float strand = swell(vec3(at.x * 7., at.z * .8 - clock * .6, at.y * 7.));
 if (flow * .5 + fine * .3 + strand * .5 + .3 <= at.z * at.z * 1.5 + body.y * .8 - .12 || body.w <= .05) discard;
 vec3 curtain_normal=normalize(cross(dFdx(spot), dFdy(spot)));
 float stream_noise=flow * 1.3 + strand * .5;
 float acidity=.45 - body.y * .4;
 ALBEDO = acid(acidity, stream_noise, fine, curtain_normal, spot, CAMERA_POSITION_WORLD) * (.62 + strand * .3);
}
