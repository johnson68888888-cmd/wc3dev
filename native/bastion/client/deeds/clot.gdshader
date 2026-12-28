// A heavy drop of eclipse fire: hot at the heart of its flow, a skin already dark, never a bright rim.
shader_type spatial;
render_mode unshaded,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
varying vec3 own;
varying flat float hot;
void vertex(){
 own=VERTEX;
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){
 float k=(surge(own*4.5)*.9+.45)*max(hot,0.);
 vec3 skin=mix(vec3(.035,.004,.006),vec3(1.19,.168,.0168),smoothstep(.12,.42,k));
 ALBEDO=mix(skin,vec3(2.04,1.445,.68),smoothstep(.5,.85,k));
}
