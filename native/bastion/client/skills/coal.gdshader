// A dark layer of schist breaks up the flame, with incandescent seams facing the draught.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/furnace.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec4 heat;
varying vec3 dye;
varying vec3 at;
void vertex(){
 heat=INSTANCE_CUSTOM;
 at=VERTEX;
 dye=COLOR.rgb;
}
void fragment(){
 float crust=field(at*8.17+heat.x);
 vec3 stone=texture(paint,UV).rgb;
 float fire=unit(1.-abs(.49-crust)*9.)*(1.-smoothstep(.36,.93,heat.z));
 ALBEDO=stone*.26;
 EMISSION=coals(fire)*dye*.81;
 ROUGHNESS=.77;
}
