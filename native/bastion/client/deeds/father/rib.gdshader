// Old bone rises out of the soil. Marrow follows the painted grain up from the joint on the closing beat.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/salvage.gdshaderinc"
varying vec3 bone;
varying flat vec2 kin;
void vertex(){
 kin=INSTANCE_CUSTOM.xy;
 bone=VERTEX;
 VERTEX+=NORMAL*surge(VERTEX*vec3(6.,3.4,6.)+kin.y)*.005*(1.-bone.y*.6);
}
void fragment(){
 vec3 p=bone*vec3(24.,3.2,13.)+kin.y*3.1;
 float grain=surge(p),pit=surge(p*.55),line=abs(surge(p*1.5+7.));
 float run=ebb(.09,-.12,bone.y-kin.x*.8+grain*.09+pit*.16);
 float drip=ebb(.02,-.25,bone.y-kin.x-.3+line*1.4)*smoothstep(-.1,.2,pit);
 float wet=clamp(run+drip*.7,0.,1.);
 ALBEDO=mix(texture(painted,UV).rgb*vec3(.79,.73,.63),vec3(.085,.004,.005),wet*.94);
 ALBEDO=mix(ALBEDO,vec3(.06,.042,.028),ebb(.2,.02,bone.y+pit*.08)*.8);
 ROUGHNESS=mix(clamp(texture(polish,UV).g,.51,.92),.3,wet);
 NORMAL=relief_normal(VERTEX,NORMAL,UV,.75);
}
