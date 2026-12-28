// A torn wall of molten ground.
shader_type spatial;
render_mode unshaded,cull_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
#include "res://deeds/skin.gdshaderinc"
uniform float clock;
#include "res://deeds/wall.gdshaderinc"
void fragment(){
 vec3 p=vec3(at.x,at.z*body.w*.55-clock*1.2,at.y)+body.z;
 float flow=surge(p*vec3(1.5,.75,1.5));
 float fine=swell(p*vec3(5.2,1.7,5.2));
 // The sheet thins towards its lip and tears into strings, and all over as it falls.
 if(flow*.6+fine*.38+.3<at.z*at.z*.72+body.y*.75-.38||body.w<.05)discard;
 ALBEDO=molten(1.02-at.z*.36-max(body.x,0.)*.24-body.y*.2,flow,fine);
}
