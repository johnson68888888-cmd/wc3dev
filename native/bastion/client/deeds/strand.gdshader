// A thread of blood whose beads run along it, or a cut as thin as a hair. Raw row as in card.gdshader; the first number
// of its colour is its light 0..2.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform bool hair=false;
uniform float clock;
varying flat vec2 run;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 run=vec2(MODEL_MATRIX[0][2],INSTANCE_CUSTOM.x);
 vec3 side=normalize(cross(way,CAMERA_POSITION_WORLD-p));
 VERTEX=(VIEW_MATRIX*vec4(p+side*VERTEX.x*MODEL_MATRIX[3][0]+way*VERTEX.y*MODEL_MATRIX[3][1],1.)).xyz;
}
void fragment(){
 float u=UV.x*2.-1.,v=1.-UV.y;
 if(hair){
  u=abs(u);
  float taper=max(1.-(v*2.-1.)*(v*2.-1.),0.);
  float core=taper>.01?ebb(taper*.24,taper*.1,u):0.;
  float halo=taper*exp(u*-5.)*ebb(1.,.6,u);
  float a=min(core*min(run.y,1.)+halo*.3*run.y,1.);
  if(a<.01)discard;
  ALBEDO=(vec3(1.5,1.5,1.6)*core+vec3(.55,.15,.18)*halo)*run.y;
  ALPHA=a;
 }else{
  float at=v*3.-clock*2.6+run.x;
  float bead=swell(vec3(at*1.7,run.x,9.))*.5+.5;
  float off=abs(u-swell(vec3(at*.8,run.x,1.))*.3)/(bead*bead*.34+.16);
  float body=ebb(1.,.72,off);
  if(body<.02)discard;
  float full=sqrt(max(1.-off*off,0.));
  vec3 blood=mix(vec3(.09,.002,.004),vec3(.2,.003,.007),full);
  ALBEDO=(blood+smoothstep(.8,.97,full)*.03+vec3(.5,.004,.012)*full*run.y)*body;
  ALPHA=body;
 }
}
