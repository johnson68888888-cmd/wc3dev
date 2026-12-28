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
 float hair=swell(p*vec3(13.,3.2,13.));
 // It tears into ropes: the higher, the more air between them.
 float left=flow*.6+fine*.42+hair*.22*at.z+.3-(at.z*at.z*.72+body.y*.75-.38);
 if(left<=0.||body.w<=.05)discard;
 float film=ebb(.3,.02,left);
 // The folds that run in it make its skin, never the corners of the sheet.
 vec3 n=normalize(mat3(VIEW_MATRIX)*side);
 n*=dot(n,VIEW)<0.?-1.:1.;
 float high=flow*.34+fine*.15+hair*.035;
 vec3 sx=dFdx(VERTEX),sy=dFdy(VERTEX);
 vec3 a=cross(sy,n),b=cross(n,sx);
 float det=dot(sx,a);
 NORMAL=normalize(max(abs(det),1e-9)*n-sign(det)*clamp(dFdx(high),-.2,.2)*a-sign(det)*clamp(dFdy(high),-.2,.2)*b);
 // Nearly black where it is thick, its own colour only where the light comes through the thin lips.
 ALBEDO=mix(deep*(1.+.8*max(fine,0.)),thick(flow,fine,1.-body.y),.25+.6*film);
 EMISSION=pale*film*.16;
 ROUGHNESS=.2+abs(hair)*.22;
 SPECULAR=.55;
}
