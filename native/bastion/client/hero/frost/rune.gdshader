// Runes round a circle, lying in its plane or standing on it as a wall. Each is written by a pen and has
// depth: the light
// of its strokes reaches back from the face. Custom: written share, turn, strength, number of runes.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
uniform bool upright=false;
varying flat vec4 fx;
varying vec3 dye;
varying vec2 slope;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float a=UV.x*TAU;
 vec3 out_dir=vec3(cos(a),0.,sin(a));
 vec3 along=vec3(-sin(a),0.,cos(a));
 VERTEX=upright?out_dir+vec3(0.,UV.y,0.):out_dir*mix(.78,1.,UV.y);
 vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 vec3 v=normalize(w-CAMERA_POSITION_WORLD);
 float r=length(MODEL_MATRIX[0].xyz);
 vec3 across=normalize(mat3(MODEL_MATRIX)*(upright?vec3(0.,1.,0.):out_dir));
 vec3 run=normalize(mat3(MODEL_MATRIX)*along);
 float deep=dot(v,cross(run,across));
 deep=max(abs(deep),.34);
 // Metres sideways for each metre of depth, in half heights of a rune.
 float half_high=upright?length(MODEL_MATRIX[1].xyz)*.3:r*.11;
 slope=vec2(dot(v,run),dot(v,across))/deep/half_high;
}
void fragment(){
 float n=fx.w;
 float y=upright?(UV.y-.56)/.3:UV.y*2.-1.;
 float wide=(upright?length(MODEL_MATRIX[0].xyz)*TAU/n/(length(MODEL_MATRIX[1].xyz)*.3):TAU*.89/(.11*n));
 float u=(UV.x+fx.y)*n;
 float aa=fwidth(y);
 float deep=(upright?.05:.028*length(MODEL_MATRIX[0].xyz));
 float core=0.,face=0.,back=0.,halo=0.;
 for(int i=0;i<6;i++){
  float z=float(i)/5.;
  vec2 s=vec2(u,y)+slope*deep*z*vec2(1./wide,1.);
  float id=mod(floor(s.x),n);
  // Two pens start side by side and meet on the far side.
  float turn=min(id,n-1.-id)*2.+(id<n*.5?0.:1.);
  float pen=clamp((fx.x*(n+5.)-turn)/5.,0.,1.);
  float d=rune(vec2((fract(s.x)-.5)*wide,s.y),id,pen);
  float ink=1.-smoothstep(.092-aa,.092+aa,d);
  if(i==0){
   face=ink;
   core=1.-smoothstep(.0,.075,d);
   // The wet end of the stroke burns while the pen is on it.
   halo=exp(-d*5.5)*(.34+1.3*windowed(pen,.3)*step(pen,.999));
  }else back=max(back,ink*(1.-z*.72));
 }
 float edge=1.-smoothstep(1.05,1.3,abs(y));
 float k=fx.z;
 float shimmer=.86+.14*vl(vec2(u*2.7,fx.x*3.));
 vec3 light=cold(.45+.85*core)*face*(.62+.62*core)*shimmer+cold(.26)*back*(1.-face)*.75+cold(.3)*halo*edge*.36;
 float dark=max(max(face*.72,back*.62),halo*.42*edge);
 if(upright){
  float hem=pow(unit(1.-UV.y),2.4)*smoothstep(0.,.03,UV.y);
  float folds=surf(vec2(UV.x*31.,UV.y*1.7-fx.y*23.));
  light+=cold(.42)*hem*smoothstep(.34,.72,folds)*.62;
  dark+=hem*.1;
 }
 ALBEDO=light*k*dye;
 ALPHA=clamp(dark*k,0.,.86);
}
