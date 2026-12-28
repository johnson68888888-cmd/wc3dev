// One stretch of a stroke of light with a pale core. Raw row: its two points, and half its width at each as a vector.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
float ebb(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
#include "res://deeds/cutair.gdshaderinc"
varying flat vec4 tint;
varying float along;
varying float side;
void vertex(){
 vec3 a=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 b=vec3(MODEL_MATRIX[3][0],MODEL_MATRIX[0][1],MODEL_MATRIX[1][1]);
 vec3 wa=vec3(MODEL_MATRIX[2][1],MODEL_MATRIX[3][1],MODEL_MATRIX[0][2]);
 vec3 wb=vec3(MODEL_MATRIX[1][2],MODEL_MATRIX[2][2],MODEL_MATRIX[3][2]);
 side=VERTEX.x*2.;
 tint=INSTANCE_CUSTOM;
 along=mix(tint.y,tint.z,VERTEX.y+.5);
 vec3 p=VERTEX.y>0.?b+wb*side:a+wa*side;
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz;
}
void fragment(){
 // Silk hides what is behind it: its cover is written with a minus.
 if(tint.w>=8.){
  // A cut of gold, or from 10 on of wind: how bright, and where along it this stretch begins and ends.
  bool wind=tint.w>=10.;
  vec4 q=cut_air(along*(wind?3.1:1.7),side*.5+.5,(wind?11.:9.)-tint.w,tint.x*7.,(wind?vec3(.5,1.05,1.9):vec3(1.9,1.08,.3))*tint.x,smoothstep(0.,.3,along)*(1.-smoothstep(.9,1.,along)),SCREEN_UV);
  ALBEDO=q.rgb;
  ALPHA=q.a;
 }else if(tint.w<0.){
  float cloth=ebb(1.,.92,abs(side))*min(-tint.w*1.6,1.);
  ALBEDO=(tint.rgb+vec3(.11,.0014,.0035)*smoothstep(.8,1.,abs(side)))*cloth;
  ALPHA=cloth;
 }else if(tint.w>=4.){
  // Lightning: a hair of white in a sheath of its colour, and air that glows about it.
  float d=abs(side),on=min(tint.w-4.,1.);
  float hair=ebb(.2,.05,d),air=exp(d*-4.2)*ebb(1.,.6,d);
  ALBEDO=(tint.rgb*air*1.25+vec3(1.7,1.9,2.2)*hair)*on;
  ALPHA=hair*on;
 }else{
 float d=abs(side);
 float cover=d<.25?mix(1.,.79,d*4.):.79*(1.-(d-.25)/.75);
 float a=min(cover*tint.w,1.);
 ALBEDO=(tint.rgb+vec3(1.55,1.15,.85)*max(1.-d*4.,0.))*a;
 ALPHA=a;
 }
}
