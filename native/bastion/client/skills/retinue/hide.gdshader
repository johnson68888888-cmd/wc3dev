// Keep mesh, normals, tangent frame and cast silhouette on one palette sample. Preserve metal and silk highlights.
shader_type spatial;
render_mode cull_disabled,diffuse_burley,specular_schlick_ggx;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D finish:filter_linear_mipmap;
uniform sampler2D weave:hint_normal,filter_linear_mipmap_anisotropic;
#include "res://skills/retinue/palettes.gdshaderinc"
varying vec3 rest;
varying flat vec4 pose;
varying flat vec3 dye;

// The fingers follow the actual lance, even when the rider changes target between two gallop poses.
uniform vec4 handle=vec4(0.,0.,0.,-1.);
vec3 shaft(float encoded){
 vec2 oct=vec2(mod(encoded,256.),floor(encoded/256.))*(2./255.)-1.;
 vec3 n=vec3(oct,1.-abs(oct.x)-abs(oct.y));
 float t=max(-n.z,0.);
 n.xy+=mix(vec2(t),vec2(-t),greaterThanEqual(n.xy,vec2(0.)));
 return normalize(n);
}
void close_hand(inout mat4 skin,vec4 joints,vec4 sample_at,vec4 event,float lane){
 float weight=0.;
 if(floor(joints.x)==handle.w)weight+=fract(joints.x)*2.;
 if(floor(joints.y)==handle.w)weight+=fract(joints.y)*2.;
 if(weight<.0001)return;
 mat3 hand=mat3(blend_skin(vec4(handle.w+.5,0.,0.,0.),event,lane));
 vec3 from=normalize(vec3(0.,0.,1.)*hand);
 vec3 to=shaft(sample_at.w-1.);
 float cosine=dot(from,to);
 vec3 v=cross(from,to);
 mat3 k=mat3(vec3(0.,v.z,-v.y),vec3(-v.z,0.,v.x),vec3(v.y,-v.x,0.));
 mat3 shift=hand*transpose(k+k*k/max(1.+cosine,.0001));
 // Rotate the hand's part of the skin around the bind-space grip. Leave the sleeve in place.
 skin[0]+=weight*vec4(shift[0],-dot(handle.xyz,shift[0]));
 skin[1]+=weight*vec4(shift[1],-dot(handle.xyz,shift[1]));
 skin[2]+=weight*vec4(shift[2],-dot(handle.xyz,shift[2]));
}
void vertex(){
 pose=INSTANCE_CUSTOM;
 rest=VERTEX;
 dye=COLOR.rgb;
 if(texel.x>0.){
  mat4 m=blend_skin(CUSTOM0,pose,COLOR.a);
  if(handle.w>=0. && pose.w>.5)close_hand(m,CUSTOM0,pose,INSTANCE_CUSTOM,COLOR.a);
  VERTEX=(vec4(VERTEX,1.)*m).xyz;
  NORMAL=normalize((vec4(NORMAL,0.)*m).xyz);
  TANGENT=normalize((vec4(TANGENT,0.)*m).xyz);
  BINORMAL=normalize((vec4(BINORMAL,0.)*m).xyz);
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
  float level=pose.y-boundary(rest);
  if(level<0.)discard;
  edge=1.-smoothstep(.0,.044,level);
 }
 if(!FRONT_FACING)NORMAL=-NORMAL;
 float rim=pow(clamp(1.-dot(NORMAL,VIEW),.0,1.),3.);
 if(style==5)edge*=.631;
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
  aura+=vec3(.36,.093,.052)*tip*(.41+.36*sin(rest.z*26.+rest.x*11.+lit*.719)+.67*rim);
 }
 if(style==5 && pose.w>.1){
  aura+=(base+rim)*vec3(.31,.116,.176);
  base*=vec3(.78,.31,.52);
 }
 if(style==6)aura+=vec3(.019,.18,.468)*(.04+luma);
 if(style==7)aura+=vec3(.021,.96,1.08)*smoothstep(.21,.38,base.g-base.r)*(.42+lit);
 if(style==8){
  // Cool inlay along the outer flight feathers keeps the silhouette legible against dark rock.
  float tip=smoothstep(.195,.476,abs(rest.x));
  float metal=smoothstep(.062,.471,luma);
  float enamel=smoothstep(.024,.21,base.g-base.r);
  aura+=fire*(lit*(gold+rim*.3)+enamel*(.29+.53*lit)+tip*(.187*metal+.284*rim));
  aura+=vec3(1.13,.657,.196)*gold*(.246+.413*lit);
 }
 if(style==9)aura+=fire*lit*(gold+rim*.3);
 if(style==9){
  // A stress wave travels over the raised boss and catches the real brass borders of the plate.
  float age=pose.w;
  vec2 hit=rest.xy-vec2(0.,.49);
  float span=length(vec3(hit,rest.z-.227));
  float ring=exp(-abs(span-.836*(1.-exp(-age*5.71)))*24.);
  float show=step(0.,age)*(1.-smoothstep(.113,.57,age));
  float shine=ring*show*(.149+.81*gold+.543*rim)*(.71+.386*ridges(rest.xy*17.3));
  aura+=fire*(shine*1.27+gold*.116);
  orm.g=mix(orm.g,orm.g*.754,gold);
 }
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
 float dry=1.-smoothstep(.21,.75,METALLIC);
 float finish_scale=style==6 || style==7 || style==12?.86:.86+.122*dry;
 ROUGHNESS=clamp(orm.g*finish_scale,.232,.893);
 SPECULAR=.5-dry*.238*smoothstep(.324,.671,ROUGHNESS);
 EMISSION=(aura+base*(.063+lit*.146))*dye;
}
