// What the great sword leaves in the air. Raw row: root and tip of the blade at one moment and at the one
// before. Instance:
// seconds left of each 0..1, the first below zero for the night and above it for the fire, and how hard it cut then.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
uniform float clock;
varying vec3 cut;
varying flat float sun;
void vertex(){
 vec3 r0=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 t0=vec3(MODEL_MATRIX[3][0],MODEL_MATRIX[0][1],MODEL_MATRIX[1][1]);
 vec3 r1=vec3(MODEL_MATRIX[2][1],MODEL_MATRIX[3][1],MODEL_MATRIX[0][2]);
 vec3 t1=vec3(MODEL_MATRIX[1][2],MODEL_MATRIX[2][2],MODEL_MATRIX[3][2]);
 float x=VERTEX.x+.5;
 bool later=VERTEX.y>0.;
 sun=step(0.,INSTANCE_CUSTOM.x);
 cut=later?vec3(x,INSTANCE_CUSTOM.y,INSTANCE_CUSTOM.w):vec3(x,abs(INSTANCE_CUSTOM.x),INSTANCE_CUSTOM.z);
 vec3 p=later?mix(r1,t1,x):mix(r0,t0,x);
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz;
}
void fragment(){
 if(sun<.5){
  // The way of the sword through the night: the piece laid at one moment keeps its folds.
  float cut_time=(clock-(1.-cut.y)*.34)*1.6;
  vec4 q=cut_air(cut_time,cut.x,1.-cut.y,2.7,vec3(.95,.72,2.),smoothstep(0.,.3,cut.y)*cut.z,SCREEN_UV);
  ALBEDO=q.rgb;
  ALPHA=q.a;
 }else{
  float age=1.-cut.y;
  float laid=clock-age*.34;
  vec4 q=cut_air(laid*1.6,cut.x,age*.8,3.3,pale_fire(.75-age*.4)*1.2,smoothstep(0.,.25,cut.y)*cut.z,SCREEN_UV);
  ALBEDO=q.rgb;
  ALPHA=q.a;
 }
}
