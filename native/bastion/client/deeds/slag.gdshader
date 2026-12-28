// A gob of molten ground.
shader_type spatial;
render_mode unshaded,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/skin.gdshaderinc"
varying vec3 own;
varying flat float hot;
void vertex(){
 own=VERTEX;
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){ALBEDO=molten(hot,surge(own*1.6),swell(own*4.2));}
