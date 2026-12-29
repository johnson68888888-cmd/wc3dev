// The running train, bridge and hands have independent transforms and share a polished gold finish.
shader_type spatial;
render_mode cull_disabled,unshaded;
#include "res://skills/enamel.gdshaderinc"
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 n*=sign(dot(n,VIEW));
 float reveal=emerge();
 vec3 metal=time_metal(n,VIEW,reveal);
 ALBEDO=stain*metal*escapement.w;
}
