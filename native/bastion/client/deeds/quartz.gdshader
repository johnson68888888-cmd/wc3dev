// Violet crystal that grew in a breath: six sides and a tip, clear at the point, clouded at the root, cracks inside.
// As a star it is a lump of dark stone split by the same light. Custom: heat, seed in w.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/cut.gdshaderinc"
uniform bool star=false;
varying vec3 own;
varying vec3 look;
varying flat vec2 fx;
varying flat mat3 turn;
void vertex(){
 fx=INSTANCE_CUSTOM.xw;
 vec3 d=normalize(VERTEX);
 if(star){
  float r=1.05;
  for(float k=0.;k<11.;k++){
   vec4 q=facet(k,fx.y);
   float c=dot(d,q.xyz);
   if(c>.04)r=min(r,q.w/c);
  }
  own=d*r;
  VERTEX=own*.62;
 }else{
  // More of the ball for the tip and the edges of a slim body.
  d=normalize(d*vec3(.42,1.,.42));
  own=d*grown_at(d,fx.y);
  VERTEX=own;
 }
 vec3 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 turn=mat3(MODEL_MATRIX[0].xyz/size.x/size.x,MODEL_MATRIX[1].xyz/size.y/size.y,MODEL_MATRIX[2].xyz/size.z/size.z);
 vec3 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 look=transpose(mat3(MODEL_MATRIX[0].xyz/size.x,MODEL_MATRIX[1].xyz/size.y,MODEL_MATRIX[2].xyz/size.z))*(at-CAMERA_POSITION_WORLD);
}
void fragment(){
 vec3 d=normalize(own),n=d,v=normalize(look);
 float k=fx.x,gap;
 if(star){
  float a=9.,b=9.;
  for(float i=0.;i<11.;i++){
   vec4 q=facet(i,fx.y);
   float c=dot(d,q.xyz);
   float r=c>.04?q.w/c:9.;
   if(r<a){b=a;a=r;n=q.xyz;}else b=min(b,r);
  }
  gap=b-a;
 }else{
  vec4 f=grown_face(d,fx.y);
  n=f.xyz;
  gap=f.w;
 }
 NORMAL=normalize((VIEW_MATRIX*vec4(turn*n,0.)).xyz);
 float rim=pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),3.);
 vec3 in_=normalize(refract(v,n,.68)+v*.001);
 if(star){
  // Crust with a burning inside: it shows in the cracks, wider where the lump is thin.
  float grit=swell(own*9.+fx.y),lump=surge(own*3.1+fx.y);
  float crack=ebb(.075,.0,abs(lump+.08*grit))*smoothstep(-.35,.45,swell(own*2.3-fx.y))+ebb(.03,0.,gap)*.25;
  ALBEDO=vec3(.055,.045,.075)*(1.+.7*grit)+vec3(.05,.02,.09)*rim;
  ROUGHNESS=.7;
  SPECULAR=.35;
  EMISSION=(vec3(.75,.12,1.5)*crack+vec3(.5,.3,.8)*crack*crack*crack*.6+vec3(.2,.05,.5)*rim)*k*.8;
 }else{
  float cloud=0.,flaw=0.;
  for(int i=0;i<4;i++){
   vec3 p=own+in_*(.03+.075*float(i));
   cloud+=.5+.5*surge(p*vec3(7.,3.4,7.)+fx.y);
   // Healed cracks: bright leaves that lie across it.
   flaw+=ebb(.05,0.,abs(swell(p*vec3(5.,8.,5.)-fx.y)))*(1.-.2*float(i));
  }
  float root=smoothstep(.15,-.45,own.y+.06*swell(own*14.));
  vec3 clear=mix(vec3(.035,.008,.1),vec3(.2,.06,.4),cloud*cloud*.07);
  ALBEDO=mix(clear,vec3(.4,.32,.5)*(.2+.16*cloud),root*.6);
  ROUGHNESS=mix(.13,.45,root);
  SPECULAR=.6;
  float edge=ebb(.012,0.,gap);
  EMISSION=vec3(.3,.05,.85)*(cloud*cloud*.03+.07*flaw)*(.35+.65*k)*(1.-.5*root)+vec3(.65,.4,1.1)*(edge*.05+rim*.3)*(.4+.4*k);
 }
}
