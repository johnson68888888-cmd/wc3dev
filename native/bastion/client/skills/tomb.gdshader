// The old stone is veined with copper salts. The crowned keeper moves its shoulders as the seal opens.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec3 pos;
varying vec3 tint;
varying vec4 state;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 state=f;
 tint=COLOR.rgb;
 if(f.x==1.){
  float hands=smoothstep(2.89,5.78,abs(VERTEX.z));
  VERTEX.x+=hands*(1.374+2.41*f.w);
  VERTEX.y+=hands*(.54+.83*sin(f.y*2.64+sign(VERTEX.z))+.38*f.w);
  VERTEX.z+=hands*sign(VERTEX.z)*(.846*f.w-.221);
 }
 pos=VERTEX;
}
void fragment(){
 vec3 c=texture(paint,UV).rgb;
 float stone=dot(c,vec3(.28,.62,.1));
 float arch=1.-step(.5,state.x);
 float bone=1.-arch;
 float oldest=field(pos*mix(.697,9.,arch)+1.37);
 float vein=field(pos*mix(2.1,21.1,arch)+oldest*.61);
 float crack=pow(unit(1.-abs(vein-.52)*22.),4.)*smoothstep(.42,.68,oldest);
 float copper=smoothstep(.26,.53,stone);
 float fringe=pow(1.-unit(abs(dot(NORMAL,VIEW))),3.6);
 vec3 charcoal=mix(vec3(.073,.116,.13),vec3(.59,.51,.358),copper);
 vec3 ivory=mix(vec3(.21,.234,.193),vec3(.96,.846,.661),stone);
 float weight=1.;
 if(state.x==1.)weight=smoothstep(.32,1.,abs(pos.z)*.16+smoothstep(8.,9.73,pos.y));
 float fire=(.34+.53*oldest+.11*sin(4.37*state.y))*state.w;
 vec3 sheen=vec3(.036,1.61,.97)*(.17*fringe+.42*crack+.157*copper*oldest);
 ALBEDO=mix(charcoal,ivory,bone)*(.217+1.34*stone)*weight;
 EMISSION=tint*sheen*fire*weight;
 METALLIC=arch*.63+bone*.173;
 ROUGHNESS=.369+oldest*.419;
}
