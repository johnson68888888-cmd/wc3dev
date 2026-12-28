// What the great sword leaves in the air. Raw row: root and tip of the blade at one moment and at the one before. Instance:
// seconds left of each 0..1, the first below zero for the night and above it for the fire, and how hard it cut then.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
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
  float left=cut.y*cut.z;
  float edge=smoothstep(.94,.975,cut.x)*ebb(1.,.985,cut.x);
  float veil=smoothstep(.25,.95,cut.x)*left*.72;
  float glow=smoothstep(.7,.96,cut.x)*left;
  ALBEDO=mix(vec3(.012,.004,.03),vec3(.3,.12,.62),glow*.4)*veil+vec3(2.1,2.2,2.7)*edge*pow(max(cut.y,0.),.6)*cut.z;
  ALPHA=veil;
 }else{
  float age=1.-cut.y;
  // The moment the blade was there: a thread stays where it was laid, and only drifts.
  float laid=clock-age*.34;
  float x=cut.x+swell(vec3(cut.x*2.5,laid*9.,clock*1.4))*.12*(age+.3);
  float broad=surge(vec3(x*5.,laid*9.,3.));
  float fine=swell(vec3(x*17.,laid*13.,8.));
  float left=broad*.6+fine*.3+x*1.25-.72-age*.62;
  float there=smoothstep(0.,.09,left)*ebb(1.02,.985,x)*smoothstep(0.,.25,cut.y)*cut.z;
  float heat=smoothstep(0.,.55,left)-age*.45+smoothstep(.9,.98,cut.x)*cut.y*.5;
  ALBEDO=pale_fire(heat)*there;
  ALPHA=there*.55;
 }
}
