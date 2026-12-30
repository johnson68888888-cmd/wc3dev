// The dial in one piece.
shader_type spatial;
render_mode cull_disabled,unshaded;
#include "res://skills/dial.gdshaderinc"
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 ALBEDO=dial_face(n*sign(dot(n,VIEW)),VIEW,emerge());
}
