// Keep mesh, normals, tangent frame and cast silhouette on one palette sample. Preserve metal and silk highlights.
shader_type spatial;
render_mode cull_disabled,diffuse_burley,specular_schlick_ggx;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D finish:filter_linear_mipmap;
uniform sampler2D weave:hint_normal,filter_linear_mipmap_anisotropic;
uniform sampler2D joint_rows:filter_linear,repeat_disable;
uniform vec2 texel=vec2(0.);
uniform int style=0;
varying vec3 rest;
varying flat vec4 pose;
varying flat vec3 dye;

mat4 bone(float joint,float row){
 vec2 coord=vec2(floor(joint)*3.+.5,row+.5)*texel;
 vec2 d=vec2(texel.x,0.);
 return mat4(textureLod(joint_rows,coord,0.),textureLod(joint_rows,coord+d,0.),
  textureLod(joint_rows,coord+2.*d,0.),vec4(0.))*(fract(joint)*2.);
}
void vertex(){
 pose=INSTANCE_CUSTOM;
 rest=VERTEX;
 dye=COLOR.rgb;
 if(texel.x>0.){
  mat4 m=bone(CUSTOM0.x,pose.x)+bone(CUSTOM0.y,pose.x);
  if(fract(CUSTOM0.z)>.0001)m+=bone(CUSTOM0.z,pose.x);
  if(fract(CUSTOM0.w)>.0001)m+=bone(CUSTOM0.w,pose.x);
  VERTEX=(vec4(VERTEX,1.)*m).xyz;
  NORMAL=normalize((vec4(NORMAL,0.)*m).xyz);
  TANGENT=normalize((vec4(TANGENT,0.)*m).xyz);
  BINORMAL=normalize((vec4(BINORMAL,0.)*m).xyz);
 }
 // Broken armour, ivory and cloth close on the rib cage from different heights.
 if(style==4 && pose.y<.999){
  float loose=1.-pose.y;
  float shard=floor(rest.y*21.)+floor(rest.x*14.)*17.;
  VERTEX+=vec3(sin(shard*6.7),-1.21+.47*sin(shard),cos(shard*11.3))*loose*loose*.45;
 }
}
vec3 glint(){
 if(style==1)return pose.w>.5?vec3(.13,.47,1.5):vec3(1.72,.51,.054);
 if(style==4)return vec3(.033,.731,.512);
 if(style==5)return vec3(1.33,.091,.319);
 if(style>=6 && style<=8)return vec3(.051,.89,1.31);
 return vec3(1.39,.604,.112);
}
void fragment(){
 vec3 base=texture(paint,UV).rgb;
 vec3 orm=texture(finish,UV).rgb;
 float luma=dot(base,vec3(.24,.67,.09));
 float gold=smoothstep(.012,.187,base.r-base.b);
 vec3 fire=glint();
 float edge=0.;
 if(pose.y<.999){
  float grain=field(rest*16.94)*.71+cloud((rest.xy+rest.z*.26)*91.)*.29;
  float mask=grain*.49+.51*clamp(rest.y,0.,1.);
  if(style==4)mask=grain*.28+.72*min(rest.y+abs(rest.x)*.43,1.);
  float level=pose.y-mask;
  if(level<0.)discard;
  edge=1.-smoothstep(.0,.044,level);
 }
 if(!FRONT_FACING)NORMAL=-NORMAL;
 float rim=pow(clamp(1.-dot(NORMAL,VIEW),.0,1.),3.);
 float lit=pose.z;
 if(style==4)lit*=.541;
 vec3 aura=fire*(rim*(.113+.73*lit)+edge*3.24);
 if(style==1){
  vec3 fur=pose.w>.5?vec3(.008,.013,.028)+base*vec3(.045,.061,.091):base*1.37;
  base=mix(fur,base,smoothstep(.08,.21,base.r-base.b));
 }
 if(style==2){
  base=mix(base,vec3(1.,.552,.118)*sqrt(luma)*1.62,.76);
  orm.b=max(orm.b,.72);
  aura+=base*(.117+.168*lit);
 }
 if(style==3)aura+=vec3(1.62,.79,.192)*smoothstep(.481,.809,luma)*(1.3+lit);
 if(style==4){
  float eyes=exp(-length((rest-vec3(0.,.86,.086))*vec3(34.,92.,39.)));
  aura+=fire*(lit*.191*gold+eyes*9.*lit);
 }
 if(style==5){
  float tip=smoothstep(.465,.681,-rest.z);
  float pale=smoothstep(.086,.34,luma);
  orm.g=max(orm.g,.77);
  vec3 silk=vec3(.83,.717,.634)*sqrt(luma);
  base=mix(base,silk,pale*(.31+.49*tip));
  aura+=vec3(.36,.093,.052)*tip*(.41+.36*sin(rest.z*26.+pose.x*.157)+.67*rim);
 }
 if(style==5 && pose.w>.1){
  aura+=(base+rim)*vec3(.31,.116,.176);
  base*=vec3(.78,.31,.52);
 }
 if(style==6)aura+=vec3(.019,.18,.468)*(.04+luma);
 if(style==7)aura+=vec3(.021,.96,1.08)*smoothstep(.21,.38,base.g-base.r)*(.42+lit);
 if(style==8 || style==9)aura+=fire*lit*(gold+rim*.3);
 // The rider and barding are blued steel. Keep the red cloth and brass fittings clear at charging speed.
 if(style==10){
  float red=smoothstep(.017,.133,base.r-base.g*2.34);
  float stud=gold*smoothstep(.054,.233,luma);
  float trim=max(red,stud);
  vec3 iron=vec3(.736,.781,.858)*luma+vec3(.005,.007,.011);
  base=mix(iron,base*(1.13+.34*red),trim);
  orm.g=max(orm.g,.652-.16*trim);
  orm.b=mix(orm.b,min(orm.b,.51),.74);
  vec3 cool=vec3(.239,.284,.347)*(.124+.243*lit);
  aura=rim*mix(cool,fire*(.163+.176*lit),trim)+fire*edge*1.97;
 }
 ALBEDO=base*dye*1.1;
 NORMAL_MAP=texture(weave,UV).xyz;
 NORMAL_MAP_DEPTH=style==10?.558:.92;
 METALLIC=clamp(orm.b*.89,.026,.957);
 ROUGHNESS=clamp(orm.g*.86,.216,.814);
 EMISSION=(aura+base*(.063+lit*.146))*dye;
}
