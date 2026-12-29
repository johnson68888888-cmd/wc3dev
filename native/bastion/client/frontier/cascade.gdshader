// Dark teal in the mass, foam where it tears. CUSTOM0: metres fallen, place across, seed, full drop (or how
// near the rim).
shader_type spatial;
render_mode cull_disabled,depth_draw_never,shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform float clock;
uniform bool still;
varying vec4 run;
void vertex(){
 run=CUSTOM0;
 NORMAL=still?vec3(0.,1.,0.):normalize(vec3(.4,.8,.1));
}
void fragment(){
 if(still){
  float d=length(run.xy);
  float n=turbulence(run.xy*2.3+vec2(run.z,clock*.35));
  float phase=d*9.-clock*4.+n*7.;
  float ring=sin(phase);
  vec2 way=run.xy/max(d,.01);
  float glint=smoothstep(.62,.85,n)*.09+smoothstep(.93,1.,ring)*(1.-smoothstep(.1,.9,d))*.08;
  ALBEDO=mix(vec3(.006,.035,.042),vec3(.018,.1,.112),clamp(ring*.12+n*.75,0.,1.))+glint;
  NORMAL=normalize(NORMAL+(VIEW_MATRIX*MODEL_MATRIX*vec4(way.x*cos(phase)*.02,0.,way.y*cos(phase)*.02,0.)).xyz);
  ROUGHNESS=.12;
  SPECULAR=.6;
  ALPHA=.9*(1.-smoothstep(.72,.98,run.w+(turbulence(run.xy*1.7+run.z)-.5)*.5));
 }else{
  float y=run.x*1.1-clock*3.4;
  float broad=turbulence(vec2(run.y*2.2+run.z,y*.6));
  float fine=grain(vec2(run.y*9.+run.z,y*1.5));
  float strand=smoothstep(.3,.68,broad*.7+fine*.32);
  float u=clamp(run.x/run.w,0.,1.);
  float foam=smoothstep(.35,.95,strand*.6+u*.35+fine*.25);
  ALBEDO=mix(vec3(.05,.17,.19),vec3(.62,.73,.75),foam);
  ROUGHNESS=.3;
  ALPHA=strand*mix(.85,.55,u)*(1.-smoothstep(.9,1.,u))*smoothstep(0.,.02,u);
 }
}
