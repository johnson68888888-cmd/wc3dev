// What a blow of the horde throws: soil, rock that still glows in its seams, bark, lumps of bile, links of a chain.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform int kind;
varying vec3 own;
varying flat float wet;
void vertex(){
 own=VERTEX;
 wet=INSTANCE_CUSTOM.x;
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
  ALBEDO=base*.37;
  if(wet>.02){
   vec3 p=own*2.1;
   float rough=surge(p*2.1);
   float seam=border(p.xy+p.z*.63+rough*.5);
   float crack=ebb(.07,0.,seam)*smoothstep(-.1,.3,rough+wet*.3-.2)*smoothstep(.05,.6,wet);
   float down=(INV_VIEW_MATRIX*vec4(NORMAL,0.)).y;
   float k=max(crack*min(wet,1.)*.85,ebb(.35,-.7,down)*min(wet,1.)*.3);
   EMISSION=vec3(3.9,1.02,.053)*k*smoothstep(.02,.25,k)*1.5;
  }
 }else if(kind==2)ALBEDO=base;
 else if(kind==3){
  float edge=1.-abs(dot(NORMAL,VIEW));
  base*=vec3(.42,.5,.2)*mix(.35,.8,wet);
  ALBEDO=vec3(.58,.91,.044)*(base.r*1.72+base.b*.71);
  ROUGHNESS=mix(.75,.1,wet);
  EMISSION=vec3(.432,.64,.041)*.234*edge*edge*wet*dim(.35);
 }else if(kind==5){
  // Ice is dark in its body and lights up along its edges.
  float rim=1.-abs(dot(NORMAL,VIEW));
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
