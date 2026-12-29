// The mouth of a storm in the sky. The ray goes down a funnel of cloud layer by layer, so its walls slide over each
// other as the camera moves, and ends in the burning eye. Custom: age, how far it is torn open, strength, seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
varying flat vec4 fx;
varying vec2 at;
varying vec2 slope;
void vertex(){
 fx=INSTANCE_CUSTOM;
 VERTEX.xz*=1.14;
 at=VERTEX.xz;
 vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 vec3 v=normalize(w-CAMERA_POSITION_WORLD);
 vec3 x=normalize(MODEL_MATRIX[0].xyz),y=normalize(MODEL_MATRIX[1].xyz),z=normalize(MODEL_MATRIX[2].xyz);
 slope=vec2(dot(v,x),dot(v,z))/max(abs(dot(v,y)),.3);
}
const int LAYERS=9;
void throat(float t,float flash,inout vec3 light,inout float left){
 for(int i=0;i<LAYERS;i++){
  float z=(float(i)+.35)/float(LAYERS);
  vec2 q=at+slope*z*.78;
  // The throat narrows on the way down.
  float rad=length(q)/(1.-.62*z);
  float a=atan(q.y,q.x)+2.5*log(rad+.07)+t*(1.1+1.7*z)+z*1.3;
  vec2 swirl=vec2(cos(a),sin(a))*rad;
  float n=surf(swirl*3.4+vec2(z*9.1+fx.w,t*.35));
  float fine=cloud(swirl*17.+vec2(-t*.8,z*5.));
  float arm=pow(unit(.5+.5*sin(a*3.+(n-.5)*7.)),2.4);
  float wall=smoothstep(.12+.1*z,.46,rad)*(1.-smoothstep(1.02,1.3,rad));
  float body=wall*smoothstep(.2,.78,arm*.62+(n-.5)*1.2+(fine-.5)*.42+.13);
  // Light comes up the throat and catches the inner side of every arm.
  float lit=exp(-rad*4.6)*(.1+.26*z)+pow(arm,4.)*.08*fine+.3*pow(ridges(swirl*6.+vec2(z*7.,t*.5)),14.)*exp(-rad*1.3);
  lit+=flash*smoothstep(.45,.75,n)*exp(-abs(rad-.62)*4.)*.6;
  vec3 mass=vec3(.013,.021,.036)*(.3+2.*fine*fine+arm)+cold(lit*.95)*lit*(.5+.8*fine);
  float a_in=body*.62;
  light+=left*a_in*mass;
  left*=1.-a_in;
 }
}
void fragment(){
 float t=fx.x,open=fx.y;
 float r=length(at);
 if(r>1.13)discard;
 float ragged=(surf(at*3.1+vec2(fx.w,t*.7))-.5)*.34+(cloud(at*13.+t)-.5)*.1;
 float hole=open*.9-r-ragged*(.35+.65*open);
 float flash=step(.74,die(floor(t*13.)+fx.w,3.));
 vec3 light=vec3(0.);
 float left=1.;
 float inside=smoothstep(-.03,.06,hole);
 if(inside>.002){
  throat(t,flash,light,left);
  vec2 q=at+slope*.86;
  float rad=length(q)/.36;
  float a=atan(q.y,q.x)+3.1*log(rad+.05)+t*3.4;
  float strands=ridges(vec2(cos(a),sin(a))*(6.4+rad*2.)+vec2(0.,t*1.3));
  float veil=surf(vec2(cos(a),sin(a))*rad*5.+t);
  float burn=smoothstep(1.,.05,rad+(veil-.5)*.7);
  float core=smoothstep(.34,.1,rad+(veil-.5)*.5-.12*pow(strands,3.));
  light+=left*(cold(.2+burn*.7)*burn*(.02+1.5*pow(strands,7.))+cold(.8)*core*(.01+.55*pow(strands,6.)));
  light+=left*vec3(.004,.014,.036);
  left*=.05;
 }
 // Where the sky is still tearing its edge is white hot, later it only smoulders.
 float seam=exp(-abs(hole)*mix(20.,34.,open))*(1.2*exp(-max(0.,t-.3)*3.2)+.16);
 light=light*inside+cold(.9)*seam*smoothstep(.02,.12,open)*(.5+ragged*3.+.5*flash);
 float cover=(1.-left)*inside;
 // Cloud gathers behind the runes before anything opens.
 float gather=smoothstep(0.,.28,t)*smoothstep(1.13,.74,r+ragged*.9)*(1.-inside);
 float a2=atan(at.y,at.x)+2.*log(r+.1)+t*1.6;
 float pall=surf(vec2(cos(a2),sin(a2))*r*3.6);
 light+=(1.-cover)*gather*vec3(.02,.05,.1)*pall;
 cover+=gather*smoothstep(.3,.66,pall)*.68;
 ALBEDO=light*fx.z;
 ALPHA=clamp(cover*fx.z,0.,1.);
}
