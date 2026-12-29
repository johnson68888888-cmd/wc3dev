// The campaign's land: baked layers by height, the domains' own soils, and rock faces cut from one tile a step high.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://hero/grain.gdshaderinc"
#include "res://world/layers.gdshaderinc"
uniform sampler2D stone : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D rough : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D paths : filter_linear,repeat_disable;
uniform sampler2D realm : filter_linear,repeat_disable;
uniform float paths_width=640.;
uniform vec2 plaza;
uniform vec2 keep;
uniform vec3 haze : source_color;
uniform float seconds;
// The player's own land, shown while a building is in hand.
uniform sampler2D claim : filter_linear,repeat_disable;
uniform float claim_shown=0.;
varying vec3 p;
varying vec3 up;
// Per domain: layer, metres a tile covers, whether it lies loose.
const vec3 REALMS[5]={vec3(2.,9.,0.),vec3(3.,9.,1.),vec3(4.,9.,1.),vec3(5.,10.,0.),vec3(6.,10.,0.)};
void vertex(){
 p=VERTEX;
 float west=elevation(p.xz-vec2(1.,0.));
 vec4 h=vec4(west,elevation(p.xz+vec2(1.,0.)),elevation(p.xz-vec2(0.,1.)),elevation(p.xz+vec2(0.,1.)));
 up=normalize(vec3(h.x-h.y,2.,h.z-h.w));
}
float over(float w,float a,float b){return clamp((w-.4)*8.+(b-a)*2.+.5,0.,1.);}
vec4 path_weights(vec2 x,vec4 zones,out float wet){
 vec4 w=texture(paths,x/paths_width+.5);
 // The paved square belongs to the player's own keep, wherever it was founded.
 w.b=texture(paths,(x-keep+plaza)/paths_width+.5).b;
 w.r*=1.-w.b;
 w.g*=1.-w.b;
 wet=smoothstep(.07,.62,zones.r);
 w.r*=1.-wet;
 w.b*=1.-wet;
 return w;
}
void domain_soil(vec2 x,float inside,vec4 w,inout Soil s,out float lit,out float on){
 vec2 own=texture(realm,map_uv(x)).rg*vec2(inside,1.);
 lit=0.;
 on=0.;
 if(own.r>.004){
  int row=clamp(int(own.g*255./40.+.5),0,4);
  vec3 r=REALMS[row];
  vec2 u=x/r.y;
  Soil d=fine(u,r.x,dFdx(u),dFdy(u));
  if(r.z>.5){
   vec2 v=spun(x,.8,.6)/(r.y*1.73)+.37;
   d=mixed(d,fine(v,r.x,dFdx(v),dFdy(v)),smoothstep(.3,.6,w.r*.5+w.a*.5));
  }
  float lie=(d.a.a-.5+(w.r-.5)*.3)*1.6;
  on=clamp(own.r*2.-.5+lie*(1.-own.r),0.,1.);
  lit=smoothstep(.4,.62,max(d.a.r,d.a.b)-min(d.a.r,d.a.b))*on;
  s=mixed(s,d,on);
 }
}
float cliff_surface(vec3 smooth_up,vec3 face,float steep,Soil s,inout vec3 n,inout vec3 root){
 float rocky=0.;
 if(steep>0.){
  vec2 out_dir=smooth_up.xz+face.xz*.4;
  vec2 way=abs(smooth_up.xz+face.xz*2.);
  vec2 ux=vec2(p.z/13.4,p.y/2.4),uz=vec2(p.x/13.4,p.y/2.4);
  vec3 cx=texture(stone,ux).rgb,cz=texture(stone,uz).rgb;
  vec3 rx=texture(rough,ux).rgb,rz=texture(rough,uz).rgb;
  float side=over(way.x/max(way.x+way.y,.0001),rz.b,rx.b);
  float high=mix(rz.b,rx.b,side);
  float y=fract(p.y/2.4);
  float gap=min(y,1.-y)*2.4/.3+(1.-smoothstep(.44,.56,smooth_up.y));
  rocky=steep*clamp(gap+high-s.a.a,0.,1.);
  vec2 tx=(rx.xy*2.-1.)*1.1,tz=(rz.xy*2.-1.)*1.1;
  vec3 wall=normalize(vec3(out_dir.x,length(out_dir)*.42+.0001,out_dir.y));
  wall+=mix(vec3(tz.x,tz.y,0.),vec3(0.,tx.y,tx.x),side);
  n=normalize(mix(n,wall,rocky));
  root=mix(root,mix(cz,cx,side)*1.15,rocky);
 }
 return rocky;
}
float cliff_shadow(vec2 x,float rocky,vec3 face){
 // Shade gathers at the foot of a rock face.
 float north_foot=max(elevation(x+vec2(.8,.8)),elevation(x+vec2(-.8,.8)));
 float foot=max(north_foot,max(elevation(x+vec2(.8,-.8)),elevation(x+vec2(-.8,-.8))))-p.y;
 return 1.-.35*smoothstep(.4,2.,foot)*(1.-rocky)*smoothstep(.8,.95,face.y);
}
void fragment(){
 vec2 x=p.xz;
 float beyond=max(abs(x.x),abs(x.y))-span*.5;
 float inside=1.-smoothstep(-2.,2.,beyond);
 vec4 zones=texture(slopes,map_uv(x))*inside;
 float wet;
 vec4 w=path_weights(x,zones,wet);
 float grove=mix(1.,zones.b,inside);
 Soil s=layered(x,w,grove);
 float lit,on;
 domain_soil(x,inside,w,s,lit,on);
 vec3 smooth_up=normalize(up);
 vec3 face=normalize(cross(dFdx(p),dFdy(p)));
 face*=sign(face.y);
 float steep=1.-smoothstep(.5,.55,face.y);
 vec3 flat_up=normalize(mix(smooth_up,vec3(0.,1.,0.),.75*smoothstep(.8,.97,face.y)*step(smooth_up.y,.9)));
 vec3 n=laid(s.n,flat_up);
 vec3 root=s.a.rgb;
 float rocky=cliff_surface(smooth_up,face,steep,s,n,root);
 vec3 c=root*root*(w.a*.36+.82);
 c*=mix(1.,.5,smoothstep(.15,.6,-p.y));
 float roughness=mix(s.n.a,.7,rocky)*.45+.55;
 if(tundra){
  float lies=mix(1.,smoothstep(.55,.85,n.y),rocky)*(1.-w.b*.6)*mix(1.,w.a,.35)*mix(1.,.35,on)*(1.-wet);
  c=mix(c,vec3(.33,.4,.51)*(.78+.44*w.a),lies);
  roughness=mix(roughness,.75,lies);
  // A soft crust: wind ripples instead of the pebbles under it.
  n=normalize(mix(n,flat_up+vec3(s.a.a-.5,0.,w.a-.5)*.12,lies*.7));
 }
 c*=mix(.5,1.,inside);
 if(rainy){
  c*=.7;
  roughness=max(roughness*.8,.5);
 }
 c*=cliff_shadow(x,rocky,face);
 float seen=shade(x);
 // Past the playable edge the land recedes into haze instead of ending in a void.
 float remote=smoothstep(4.,78.,beyond);
 seen*=1.-remote;
 NORMAL=normalize((VIEW_MATRIX*vec4(n,0.)).xyz);
 float mine=claim_shown>0.?texture(claim,map_uv(x)).r*inside:0.;
 c=mix(c,c*vec3(.75,1.,1.45)+vec3(0.,.012,.03),smoothstep(.3,.55,mine)*claim_shown);
 ALBEDO=c*seen;
 float pulse=sin(seconds*.7+x.x*.21+x.y*.17);
 EMISSION=root*root*lit*(1.-rocky)*(pulse*.22+1.)*1.5*seen+haze*remote;
 EMISSION+=vec3(.25,.6,1.4)*smoothstep(.3,.45,mine)*(1.-smoothstep(.45,.6,mine))*claim_shown*seen;
 ROUGHNESS=roughness;
 SPECULAR=(rainy?.4:.16)*seen;
}
