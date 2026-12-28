// A drop of the corona's fire.
shader_type spatial;
render_mode unshaded,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
varying flat float hot;
void vertex(){
 VERTEX*=.55;
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){
 // A glowing coal: brightest where it faces the eye, never a pattern.
 float round_=clamp(dot(normalize(NORMAL),normalize(VIEW)),0.,1.);
 ALBEDO=corona(hot*(.45+.55*round_)+.16*round_,0.,0.);
}
