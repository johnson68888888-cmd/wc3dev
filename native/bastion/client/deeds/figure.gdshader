// One body drawn by itself: whole above or below a seam of light while the master becomes another, or a shape of
// shadow with the night sky inside it that is itself again only for the moment of a blow. Its poses and its surface are
// those of every fighter (experiments/godot-siege/game/actor.gdshader).
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map:filter_linear_mipmap_anisotropic;
uniform sampler2D bumps:filter_linear_mipmap_anisotropic;
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
uniform vec4 finish=vec4(1.,0.,.05,1.);
uniform float pose;
uniform float clock;
// A shape of shadow, and the colour of its edge.
uniform bool shadow;
uniform vec3 glow;
// How much of it is there, how much of its own colours, how its stones burn, the height of its feet.
uniform vec4 veil;
// Height of the seam, 1 whole above it, -1 whole below, 0 whole.
uniform vec2 seam;
varying vec3 spot;
varying vec3 own;
vec4 frame(int i,int slot){return texelFetch(poses,ivec2(i%width,i/width+slot*rows),0);}
vec3 unfold(float w){
 uint bits=packHalf2x16(vec2(w,0.))&65535u;
 uint code=(bits&32767u)-1024u+(bits>>15u)*30720u;
 vec2 e=vec2(float(code/247u),float(code%247u))/123.-1.;
 vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
 float t=max(-n.z,0.);
 n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
void vertex(){
 int f=int(pose);
 float t=fract(pose);
 vec4 a=frame(VERTEX_ID,f),b=t>.001?frame(VERTEX_ID,f+1):a;
 VERTEX=mix(a.xyz,b.xyz,t);
 NORMAL=normalize(mix(unfold(a.w),unfold(b.w),t));
 own=VERTEX;
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 vec3 orm=texture(surface_map,UV).rgb;
 float rim=1.-min(abs(dot(normalize(NORMAL),VIEW)),1.);
 vec3 light=vec3(0.);
 if(seam.y!=0.){
  vec3 cell=spot*2.6;
  float off=spot.y-seam.x+swell(cell)*.34+swell(cell*3.1)*.1;
  if(off*seam.y<=0.)discard;
  light+=vec3(1.5,1.,2.6)*exp(abs(off)*-5.)*1.6;
 }
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL);
 vec2 b=texture(bumps,UV).xy*2.-1.;
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(0.,1.-dot(b,b))));
 if(!shadow){
  float stone=smoothstep(.14,.4,ink.b-ink.r*.92)*smoothstep(.25,.6,max(ink.b,ink.g));
  ALBEDO=ink;
  ROUGHNESS=clamp(orm.g*finish.x*(1.-finish.y*smoothstep(.12,.9,orm.b)),finish.z,1.);
  METALLIC=orm.b*finish.w;
  EMISSION=light+ink*stone*veil.z*(dusk*.9+.6);
 }else{
  float real=veil.y;
  float grey=dot(ink,vec3(.3,.55,.15));
  float cloud=surge(own*3.2+vec3(0.,clock*-.12,0.))*.5+.5;
  float star=smoothstep(.7,.88,swell(own*34.))*(swell(own*4.+clock*.6)*.5+.6);
  vec3 edge=glow*pow(rim,3.4)*1.25+vec3(1.,1.,1.15)*pow(rim,9.)*.7;
  // Its features stay readable as lines of light, not as a flat blot.
  vec3 night=edge+glow*smoothstep(.45,.95,grey)*.13+glow*pow(cloud,4.)*.3+vec3(1.3,1.25,1.6)*star*1.1;
  vec3 lit=mix(night,edge*.4+ink*.22,real)*(veil.z*.4+.5);
  // It comes and goes in tatters, and has no feet: below the knee it is smoke.
  float up=spot.y-veil.w;
  float wisp=swell(vec3(spot.xz*2.4,up*1.1-clock*1.3))*.5+.5;
  float left=min(up-wisp*1.15-.12,(veil.x*1.7-up/7.*.6-wisp)*2.);
  if(left<=0.)discard;
  ALBEDO=mix(glow*(grey*.09+.012),ink,real);
  ROUGHNESS=.82;
  METALLIC=0.;
  EMISSION=lit+glow*ebb(.22,0.,left)*1.5;
 }
}
