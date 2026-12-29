// Blood that hangs in the air: beads of it swell out of the soaked soil, climb slowly, and on a beat of the heart a
// whole round of them is dragged into the open ribs. Or one single drop, on the tip of an antler, falling or lying.
// A round: fx: seconds until the beat that drinks it, its number, clock, strength. dye: the way to the heart, 1. A
// drop: fx: width, how many times longer than wide, how far it has soaked away, 0. dye.a is 0.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,skip_vertex_transform,cull_disabled,depth_draw_never;
render_mode shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float reach=6.;
global uniform float dusk;
const float HANG=2.2,PULL=.9,BEADS=60.;
varying flat float soaked;
varying flat float seen;
float land(vec2 p){return textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r;}
vec3 drawn(vec3 s,vec3 heart,float k,float high,float left){
 float rise=1.-max(0.,left-PULL)/HANG,sway=.16*rise;
 vec3 p=s+vec3(sway*sin(left*1.7+k),(.5+2.9*high)*pow(rise,1.4),sway*cos(left*1.3+k*2.));
 return mix(p,heart,pow(max(0.,1.-left/PULL),2.6));
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 vec3 p=MODEL_MATRIX[3].xyz,dir=vec3(0.,-1.,0.);
 float wide=fx.x,long=fx.y;
 soaked=fx.z;
 bool there=VERTEX.z<.5&&fx.z<1.;
 if(COLOR.a>.5){
  float id=VERTEX.z,k=fx.y*53.+id;
  vec4 v=vec4(random2(vec2(k,1.3)),random2(vec2(k,2.9)),random2(vec2(k,3.7)),random2(vec2(k,12.1)));
  float whole=HANG+PULL,left=fx.x+.35*random2(vec2(k,11.3));
  float a=(id+v.x)/BEADS*TAU,r=reach*.94*sqrt(.06+.94*v.y);
  vec3 s=p+vec3(sin(a)*r,0.,cos(a)*r),heart=p+COLOR.rgb;
  s.y=land(s.xz);
  float high=pow(v.z,1.5);
  p=drawn(s,heart,mod(k,97.),high,left);
  vec3 step_=drawn(s,heart,mod(k,97.),high,left-.02)-p;
  float speed=length(step_)/.02;
  dir=step_/max(speed*.02,1e-5);
  long=min(9.,1.2+speed*.42);
  wide=(.07+.12*pow(v.w,2.4))*min(1.,(whole-left)/.35)*fx.w/pow(long,.3);
  soaked=0.;
  there=left>.02&&left<whole;
 }
 vec4 mid=VIEW_MATRIX*vec4(p,1.);
 vec2 up=(VIEW_MATRIX*vec4(dir,0.)).xy;
 float along=length(up);
 up=along>.01?up/along:vec2(0.,1.);
 // Seen from its end a long drop is round.
 long=mix(1.,long,along);
 float pixel=2.2*-mid.z/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y);
 seen=clamp(wide/pixel,.25,1.);
 wide=max(wide,pixel);
 mid.xy+=vec2(-up.y,up.x)*(UV.x-.5)*wide-up*(UV.y-.5)*wide*long;
 POSITION=there?PROJECTION_MATRIX*mid:vec4(0.,-900.,0.,1.);
}
void fragment(){
 // A dark core, light let through at the rim and one small hard highlight.
 vec2 p=vec2(UV.x*2.-1.,1.-UV.y*2.);
 float d=length(p);
 float whole=(1.-smoothstep(.86,1.,d))*(1.-soaked);
 float lit=p.y*.3-p.x*.15+.45;
 float through=smoothstep(.35,.95,d)*(1.-smoothstep(-.9,.7,p.y))*.5;
 float shine=(1.-smoothstep(.05,.2,length(p-vec2(-.32,.4))))*.3;
 ALBEDO=(vec3(.17,.005,.008)*(lit+through)+shine)*mix(1.,.45,dusk)*whole*seen;
 ALPHA=whole*.94*seen;
}
