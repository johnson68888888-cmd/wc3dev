// The building to come, drawn in the green of a free plot. It gives way from the ground up to the finished walls.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://rim.gdshaderinc"
instance uniform float cut = 0.;
instance uniform float strength = 1.;
instance uniform float top = 3.;
varying vec3 spot;
void vertex() { spot = VERTEX; }
void fragment() {
 float over = spot.y - cut;
 if (over < -.06) discard;
 float rim = rim_light(normalize(NORMAL),normalize(VIEW));
 float scan = smoothstep(.75, 1., sin(spot.y * 9. - TIME * 5.));
 float sweep = exp(-abs(fract(TIME * .55) * (top - cut + .5) - over) * 7.);
 float heat = exp(-max(over, 0.) * 9.);
 ALBEDO = vec3(.02, .72, .06) * (rim * rim * .62 + .06 + scan * .13 + sweep * .16 + heat * .22) * strength;
}
