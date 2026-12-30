// Oxide in the cuts, old gold on the raised lip. Only the stones and the sweep have light of their own.
shader_type spatial;
render_mode cull_disabled;
#define LOOSE
#include "res://skills/enamel.gdshaderinc"
#include "res://deeds/father/scatter.gdshaderinc"
uniform vec4 shafts[8];
varying flat vec3 decay;

void vertex(){
 escapement=INSTANCE_CUSTOM;
 finish=UV.x;
 point=VERTEX;
 key_light=vec3(0.);
 stain=COLOR.rgb;
 decay=vec3(0.);
 bool broken=escapement.y<0.;
 if(broken){
  decay=vec3(escapement.xw,1.-COLOR.a);
  escapement=vec4(0.,1.,1.,0.);
 }
 if(UV.y>.5&&INSTANCE_CUSTOM.y!= -1.){
  vec4 joint=shafts[int(UV.y)-1];
  float a=joint.z+joint.w*TAU*escapement.x;
  mat2 roll=mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a)));
  VERTEX.xy=joint.xy+roll*point.xy;
 }
 if(broken)VERTEX=scatter(VERTEX,INSTANCE_CUSTOM,UV.y,mat3(MODEL_MATRIX));
}

void fragment(){
 float reveal=emerge();
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 vec2 at=point.xy+point.z*vec2(.47,.91);
 float pits=cloud(at*67.);
 float patina=cloud(at*6.4);
 float wear=smoothstep(.27,.79,.56*pits+.44*patina);
 float k=mod(finish,10.);
 bool jewel=k==6.;
 bool edge=k==2.;
 vec3 iron=vec3(.019,.017,.016);
 vec3 gold=vec3(.37,.212,.071);
 vec3 metal=iron;
 if(k==1.)metal=gold*.62;
 if(edge)metal=gold*1.32;
 if(k==3.)metal=vec3(.113,.064,.027);
 if(k==7.)metal=vec3(.41,.35,.23);
 if(k==9.)metal=gold*.78;
 if(finish>=10.)metal=mix(iron,metal,.34);
 if(jewel)metal=vec3(.25,.005,.009);
 ALBEDO=mix(metal*.36,metal,wear)*(1.-reveal*.54);
 METALLIC=edge?.68:.43;
 ROUGHNESS=mix(.69,edge?.28:.43,wear);
 if(jewel)EMISSION=vec3(.67,.008,.006)*(.53+wear*.76)*(1.-smoothstep(.0,EXTINGUISH,decay.x));
 if(decay.y>0.){
  if(k==4.&&point.z>.0&&length(point.xy)>.46){
   ALBEDO*=mix(vec3(1.),vec3(1.64,.57,.66),decay.z);
  }
  if(finish==0.){
   float score=cloud(vec2(length(point.xy)*31.,point.z*208.));
   float chip=smoothstep(.39,.85,score*pits+patina*.32);
   ALBEDO=mix(iron,vec3(.29,.21,.15),chip);
   ROUGHNESS=.79-chip*.47;
  }
  if(wear+.12<1.13*smoothstep(.22,decay.y,decay.x))discard;
 }
}
