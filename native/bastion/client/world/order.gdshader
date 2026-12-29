// A ring closing in on the ordered spot, with four arrows pointing to its middle.
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://world/drape.gdshaderinc"
varying flat vec2 state;
varying vec2 q;
varying float drop;
void vertex() {
 state = INSTANCE_CUSTOM.xy;
 q = VERTEX.xz * 2.;
 vec2 p = MODEL_MATRIX[3].xz + q * 1.1;
 // Over the lip of a cliff the mark ends instead of running down the face.
 drop = abs(elevation(p) - elevation(MODEL_MATRIX[3].xz));
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p.x, elevation(p) + .1, p.y, 1.);
}
void fragment() {
 float t = state.x;
 float r = length(q);
 float ring = mix(1., .3, 1. - pow(1. - t, 3.));
 float s = fract(atan(q.y, q.x) / (PI * .5) + .5) - .5;
 float outer=exp(-36. * abs(r - (ring + .12 + abs(s) * .5))) * step(abs(s), .16);
 float glow = exp(-28. * abs(r - ring)) + outer + exp(-12. * r) * .5;
 glow *= clamp(1. - t, 0., 1.) * clamp(20. * t, 0., 1.) * step(r, 1.) * (1. - smoothstep(.8, 1.4, drop));
 ALBEDO = (state.y > .5 ? vec3(2.4,.45,.3) : vec3(.5,2.2,.45)) * glow;
}
