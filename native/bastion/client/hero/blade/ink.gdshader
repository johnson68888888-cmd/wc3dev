// Sweeps fan out in the view plane so no brush points straight at the camera. Ground grain follows distance travelled.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform float interval;
varying vec4 stroke;
varying vec2 paper;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float u=UV.x;
 float w=UV.y*2.-1.;
 float age=fx.x;
 if(fx.w>.5){
  float seed=random2(vec2(fx.z,.74));
  float angle=fx.y+.24*age;
  vec2 dir=vec2(cos(angle),sin(angle));
  float curl=sin(u*PI);
  float sweep=(.11+1.44*u)*(.89+.17*seed)+.21*age;
  float spread=(.19+.22*curl)*(1.-.39*u);
  float bend=(seed-.5)*.57*curl+.15*u*u;
  vec4 eye=MODELVIEW_MATRIX[3];
  eye.xy+=dir*sweep+vec2(-dir.y,dir.x)*(bend+.5*w*spread);
  eye.y-=age*age*.57;
  POSITION=PROJECTION_MATRIX*eye;
  paper=vec2(u*2.8,w);
 }else{
  float step_size=length(MODEL_MATRIX[0].xyz);
  float x=u*1.012-.006;
  vec2 at=(MODEL_MATRIX*vec4(x,0.,w,1.)).xz;
  vec3 world=vec3(at.x,terrain_at(at)+.07,at.y);
  POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(world,1.);
  paper=vec2(fx.y+step_size*x,w);
 }
 stroke=vec4(age,w,fx.z,fx.w);
}
void fragment(){
 bool air=stroke.w>.5;
 float age=stroke.x+(air?0.:(1.-UV.x)*interval);
 vec2 at=paper+stroke.z;
 float wash=surf(at*vec2(.79,2.14));
 float grain=cloud(at*vec2(4.6,17.));
 float hairs=vl(vec2(at.x*.46,stroke.y*(air?5.4:16.)+wash*.39+stroke.z));
 float curl=abs(stroke.y+.25*(wash-.5));
 float tooth=.29*grain+.71*hairs;
 float streak=.83-curl+.66*(tooth-.5)+.35*(wash-.5);
 float body=smoothstep(-.04,.09,streak-age*age*.32);
 float dry=.26*wash+.74*hairs;
 float ends=min(paper.x,-stroke.w-paper.x);
 float fade=smoothstep(.0,.59,ends-.54*(1.-dry)-.22*curl);
 if(air){
  float begin=smoothstep(.0,.12,UV.x);
  float tip=1.-smoothstep(.22+.71*dry,.48+.52*dry,UV.x+.11*curl);
  fade=begin*tip*smoothstep(.21,.46,hairs-.17*UV.x);
 }else{
  fade*=smoothstep(.13,.36,hairs)*smoothstep(.0,.24,1.06-age-.37*(1.-dry)-.08*curl);
 }
 float tear=abs(tooth-.38);
 float gold=(1.-smoothstep(.008,.049,tear))*smoothstep(.51,.75,wash)*smoothstep(.26,.68,curl);
 float red=smoothstep(.68,.91,hairs)*smoothstep(.54,.74,wash);
 vec3 ink=vec3(.003,.002,.004)*(.39+grain);
 ALBEDO=ink+(vec3(1.86,.86,.13)*gold+vec3(.67,.023,.008)*red)*(1.-age);
 ALPHA=body*fade*(1.-smoothstep(air?.31:.67,1.,age));
}
