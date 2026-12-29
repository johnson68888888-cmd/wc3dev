// What a blow of the horde throws: soil, rock that still glows in its seams, bark, lumps of bile, links of a chain.
shader_type spatial;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform int kind;
varying vec3 own;
varying flat float wet;
varying flat vec3 seam_hue;
void vertex(){
 seam_hue=INSTANCE_CUSTOM.yzw;
 if(kind==6){
  // A fang of old bone; blood reaches up to `wet`, the second number is its grain.
  float n=INSTANCE_CUSTOM.y;
  VERTEX+=vec3(surge(VERTEX*vec3(7.3,2.6,7.3)+n),0.,surge(VERTEX*3.2+n))*.07;
 }
 own=VERTEX;
 wet=INSTANCE_CUSTOM.x;
}
vec3 molten_seam(vec3 normal,mat4 inverse_view){
 vec3 p=own*2.1;
 float rough=surge(p*2.1);
 float seam=border(p.xy+p.z*.63+rough*.5);
 float crack=ebb(.07,0.,seam)*smoothstep(-.1,.3,rough+wet*.3-.2)*smoothstep(.05,.6,wet);
 float down=(inverse_view*vec4(normal,0.)).y;
 float k=max(crack*min(wet,1.)*.85,ebb(.35,-.7,down)*min(wet,1.)*.3);
 vec3 hue=dot(seam_hue,vec3(1.))>.01?seam_hue:vec3(3.9,1.02,.053);
 return hue*k*smoothstep(.02,.25,k)*1.5;
}
void fragment(){
 if(kind<2||kind==5){
  // Fresh breaks have hard edges.
  NORMAL=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
  if(dot(NORMAL,VIEW)<0.)NORMAL=-NORMAL;
 }
 vec3 base=texture(paint,UV).rgb;
 ROUGHNESS=.9;
 if(kind==0){
  float run=surge(own*vec3(7.,1.7,7.));
  float coat=smoothstep(-.1,.3,wet*1.5-abs(own.y)*.8+run*.55-.35);
  ALBEDO=mix(base*.42*vec3(1.15,.8,.52),vec3(.075,.004,.006),coat*.85);
  ROUGHNESS=mix(ebb(.4,-.4,run)*.25+.62,.2,coat);
 }else if(kind==1){
  // Bedrock lit from within is paler and greyer than burnt rock.
  float grey=smoothstep(.005,.012,dot(seam_hue,vec3(1.)));
  ALBEDO=mix(base*.37,mix(base,vec3(dot(base,vec3(.3,.6,.1))),.45)*.72+.012,grey);
  if(wet>.02){
   EMISSION=molten_seam(NORMAL,INV_VIEW_MATRIX);
  }
 }else if(kind==2)ALBEDO=base;
 else if(kind==3){
  float edge=rim_light(NORMAL,VIEW);
  base*=vec3(.42,.5,.2)*mix(.35,.8,wet);
  ALBEDO=vec3(.58,.91,.044)*(base.r*1.72+base.b*.71);
  ROUGHNESS=mix(.75,.1,wet);
  EMISSION=vec3(.432,.64,.041)*.234*edge*edge*wet*dim(.35);
 }else if(kind==6){
  vec3 p=own*vec3(1.4,3.2,1.4)+seam_hue.x;
  float grain=surge(p*vec3(5.2,.8,5.2)),pit=surge(p*2.3);
  vec3 old=mix(vec3(.2,.145,.088),vec3(.56,.48,.35),smoothstep(-.35,.5,pit+own.y*.5));
  vec3 dry=old*(grain*.16+.92)*(smoothstep(-.75,-.1,pit)*.45+.55);
  float run=ebb(.1,-.16,own.y-wet*.62+grain*.1+pit*.26);
  ALBEDO=mix(dry,vec3(.1,.006,.006),run*.92);
  ROUGHNESS=mix(.72,.24,run);
 }else if(kind==5){
  // Ice is dark in its body and lights up along its edges.
  float rim=rim_light(NORMAL,VIEW);
  float veil=surge(own*5.)*.5+.5;
  ALBEDO=(vec3(.064,.27,.51)+vec3(.32,.64,.79)*rim*rim)*(.6+veil*.7);
  ROUGHNESS=.18;
  EMISSION=vec3(.16,.651,1.)*(rim*rim+.13)*wet*dim(.6)*.8;
 }else{
  ALBEDO=vec3(.242,.133,.087);
  METALLIC=.73;
  ROUGHNESS=.48;
  EMISSION=vec3(.0144,.0027,.0009);
 }
}
