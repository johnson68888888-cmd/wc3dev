// Torn sheets of light: the face of a blow, fire, a front of sound, breath. Raw row: the two edges of one span at its
// head and at its tail. Custom data: colour in one number, how much is gone, which span of how many and kind, seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
varying vec2 at;
varying flat vec3 tint;
varying flat float gone;
varying flat float seed;
varying flat int kind;
void vertex(){
 vec3 a=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 b=vec3(MODEL_MATRIX[3][0],MODEL_MATRIX[0][1],MODEL_MATRIX[1][1]);
 vec3 c=vec3(MODEL_MATRIX[2][1],MODEL_MATRIX[3][1],MODEL_MATRIX[0][2]);
 vec3 d=vec3(MODEL_MATRIX[1][2],MODEL_MATRIX[2][2],MODEL_MATRIX[3][2]);
 int ink=int(INSTANCE_CUSTOM.x+.5),own=int(INSTANCE_CUSTOM.z+.5);
 tint=vec3(float(ink&255),float((ink>>8)&255),float(ink>>16))/255.;
 tint*=tint*4.;
 gone=INSTANCE_CUSTOM.y;
 seed=INSTANCE_CUSTOM.w;
 kind=own>>13;
 float x=VERTEX.x+.5,y=VERTEX.y+.5;
 at=vec2((float(own&63)+y)/float((own>>6)&127),x);
 VERTEX=(VIEW_MATRIX*vec4(mix(mix(a,b,x),mix(c,d,x),y),1.)).xyz;
}
void fragment(){
 float s=at.x,v=at.y,u=gone;
 float x=abs(v*2.-1.);
 vec3 q=kind==0?vec3(v*6.5+seed,s*1.7+seed*3.1,seed)
  :kind==1?vec3(v*2.5+seed,s*2.-u*3.2,seed*1.7)
  :kind==2?vec3(s*8.+seed,v*1.3-u*2.4,seed)
  :vec3(v*2.9+seed,s*3.1-clock*5.5,seed);
 float n=surge(q),m=swell(q*2.1);
 vec3 c;
 float a;
 if(kind==0){
  // Streaks run along the swing, the tail tears apart, the outer edge is hottest.
  float left=1.-s;
  float torn=smoothstep(0.,.55,left*1.3-.3+n*.62-u*1.1);
  float face=pow(smoothstep(0.,.9,v),1.4)*ebb(1.,.95,v)*torn*left;
  float lip=smoothstep(.8,.945,v)*ebb(1.,.965,v)*smoothstep(.02,.42,left+n*.25-u);
  c=tint*(face*.95+lip*1.35)+mix(tint,vec3(1.),.55)*lip*pow(left,3.)*(1.-u)*1.1;
  a=face*.34;
 }else if(kind==1){
  // Narrow at the foot, licking up, eaten away from the tip.
  float heat=(1.-x)*1.25*(1.-s*.7)+n*.62+m*.17-s*.55;
  float body=smoothstep(.24,.72,heat)*smoothstep(0.,.1,s)*ebb(1.,.8,x)*ebb(1.,.82,s);
  float core=smoothstep(.7,1.15,heat);
  float life=smoothstep(0.,.16,u)*ebb(1.,.45,u);
  c=(tint*body*.95+mix(tint,vec3(1.),.42)*core*body*.95)*life;
  a=body*life*.42;
 }else if(kind==2){
  // A sharp leading edge with a ragged veil dragged behind it, open at both ends.
  float ends=smoothstep(0.,.3,s)*ebb(1.,.7,s)*(1.-u);
  float rim=smoothstep(.7,.92,v+n*.13)*ebb(1.,.95,v);
  float veil=v*v*smoothstep(-.12,.5,n+m*.3)*ebb(1.,.93,v);
  c=tint*(rim*1.25+veil*.62)*ends;
  a=(rim*.22+veil*.3)*ends;
 }else{
  // A hot heart inside a boiling, darkening sheath.
  float jet=(1.-x)*1.5+n*.72+m*.22-s*.22-u*1.5;
  float sheath=smoothstep(.3,.75,jet)*ebb(1.,.82,x)*ebb(1.,.86,s+n*.1)*smoothstep(0.,.04,s);
  float heart=smoothstep(.95,1.6,jet);
  c=tint*sheath*sheath*.95+mix(tint,vec3(1.),.38)*heart*sheath*1.05;
  a=sheath*.62;
 }
 ALBEDO=c;
 ALPHA=a;
}
