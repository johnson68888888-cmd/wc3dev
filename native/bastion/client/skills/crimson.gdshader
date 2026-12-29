// Reflected light under the siphon. Terrain positions are recomputed along the path to the palm.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/artery.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying flat vec4 data;
varying vec3 light;
varying vec2 at;
void vertex(){
 data=INSTANCE_CUSTOM;
 light=COLOR.rgb;
 float u=VERTEX.z*.63+.5;
 float x=VERTEX.x*.33;
 VERTEX.x=x+artery(unit(u),data).x;
 VERTEX.z=u;
 vec2 where=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(where)+.025-MODEL_MATRIX[3].y;
 at=vec2(x,u);
}
void fragment(){
 float d=abs(at.x);
 float n=surf(at*vec2(9.83,6.32)-vec2(.0,data.x*1.86));
 float glint=smoothstep(.57,.73,n);
 float k=smoothstep(data.z-.13,data.z+.071,at.y)*(1.-smoothstep(data.y-.16,data.y+.117,at.y));
 float hit=exp(-length(at*vec2(14.,9.)))*(1.-smoothstep(-.44,.39,data.x));
 float core=exp(-d*17.);
 vec3 wet=mix(vec3(.031,.0001,.001),vec3(.683,.013,.012),core*.483+.591*glint);
 ALBEDO=light*(wet+vec3(.327,.002,.016)*hit);
 ALPHA=unit(.833*(hit+core*k))*(1.-smoothstep(.0,.62,data.x));
}
