// A rib out of the ground: old bone with a long grain, hairline cracks and dried marrow, wet with blood up to its first
// number. The second one is its grain.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
varying vec3 own;
varying flat vec2 kin;
void vertex(){
 kin=INSTANCE_CUSTOM.xy;
 float k=UV.y;
 VERTEX+=NORMAL*surge(VERTEX*vec3(6.,3.4,6.)+kin.y)*.016*(1.-k*.6);
 own=vec3(UV.x,k,length(MODEL_MATRIX[1].xyz));
}
void fragment(){
 float a=own.x*TAU,y=own.y*own.z;
 vec3 p=vec3(cos(a)*.5,y,sin(a)*.5)+kin.y*3.1;
 float grain=surge(p*vec3(9.,1.1,9.)),pit=surge(p*vec3(3.1,2.2,3.1)),fine=swell(p*vec3(26.,4.,26.));
 float line=abs(surge(p*vec3(4.3,.8,4.3)+7.));
 float crack=ebb(.05,0.,line)*smoothstep(-.1,.35,pit);
 vec3 bone=mix(vec3(.2,.145,.085),vec3(.5,.43,.31),smoothstep(-.45,.4,pit+own.y*.35));
 bone*=1.+grain*.2+fine*.1;
 // Marrow shows where the outer skin has flaked away.
 bone=mix(bone,vec3(.17,.07,.04),ebb(-.28,-.5,pit+grain*.3)*.8);
 bone*=1.-.72*crack;
 float run=ebb(.09,-.12,own.y-kin.x*.8+grain*.09+pit*.16);
 float drip=ebb(.02,-.25,own.y-kin.x-.3+line*1.4)*smoothstep(-.1,.2,pit);
 float wet=clamp(run+drip*.7,0.,1.);
 ALBEDO=mix(bone,vec3(.085,.004,.005),wet*.94);
 // Soil clings to the foot.
 ALBEDO=mix(ALBEDO,vec3(.06,.042,.028),ebb(.2,.02,own.y+pit*.08)*.8);
 ROUGHNESS=mix(.74+grain*.1,.3,wet);
}
