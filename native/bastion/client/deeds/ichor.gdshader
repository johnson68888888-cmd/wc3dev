// A torn wall of bile or blood, lit as it stands.
shader_type spatial;
render_mode cull_disabled,skip_vertex_transform,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
#include "res://deeds/wet.gdshaderinc"
uniform float clock;
#include "res://deeds/wall.gdshaderinc"
void fragment(){
 vec3 p=vec3(at.x,at.z*body.w*.55-clock*1.1,at.y)+body.z;
 float flow=surge(p*vec3(1.3,.7,1.3));
 float fine=swell(p*vec3(4.4,1.5,4.4));
 if(flow*.6+fine*.38+.3<=at.z*at.z*.72+body.y*.75-.38||body.w<=.05)discard;
 ALBEDO=thick(flow,fine,1.-body.y);
 ROUGHNESS=.36+abs(fine)*.3;
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 NORMAL=n*sign(n.z);
}
