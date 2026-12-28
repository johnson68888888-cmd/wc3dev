// A heavy drop of eclipse fire: hot at the heart of its flow, a skin already dark, never a bright rim.
shader_type spatial;
render_mode unshaded,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
varying flat float hot;
void vertex(){
 VERTEX*=.55;
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){
 float round_=clamp(dot(normalize(NORMAL),normalize(VIEW)),0.,1.);
 float k=(.3+.5*round_)*max(hot,0.);
 vec3 skin=mix(vec3(.035,.004,.006),vec3(1.19,.168,.0168),smoothstep(.12,.42,k));
 ALBEDO=mix(skin,vec3(2.04,1.445,.68),smoothstep(.5,.85,k));
}
