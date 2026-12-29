// Torn sheets of light: the face of a blow, fire, a front of sound, breath. Raw row: the two edges of one span at its
// head and at its tail. Custom data: colour in one number, how much is gone, which span of how many and kind, seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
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
// The colours of burning by heat: a dark red edge, orange, a yellow heart. Never white, never pink.
vec3 burning(float k){
 return mix(mix(vec3(.2,.02,.002),vec3(1.25,.27,.014),smoothstep(.02,.5,k)),vec3(2.4,1.15,.24),smoothstep(.75,1.35,k));
}
// A wet thread with light running along it, and from 5 on the twelve bands of the net round a victim.
vec4 silk(float f,float v){
 float x=v*2.-1.;
 if(kind==4){
  float run=sin(f*29.-clock*13.+seed);
  float spine=exp(-6.*abs(x-run*.23));
  float gleam=pow(run*.5+.5,5.);
  vec3 c=tint*(spine*1.02+.46)+vec3(1.19,.54,.44)*spine*(gleam*.93+.11);
  return vec4(c,.86)*ebb(1.,.62,abs(x));
 }
 float y=(float(kind-5)+v)/12.;
 float warp=sin(f*18.84956+y*7.2)*1.62+cos(f*31.4159+y*12.1)*.85;
 float left=abs(sin(f*25.13274+y*78.+warp)),right=abs(sin(f*18.84956-y*53.+warp));
 float gauze=exp(-5.4*min(left,right));
 float beat=pow(sin(clock*12.+seed-y*5.)*.5+.5,3.);
 float lit=cos(f*6.28318+seed)*.35+.65;
 vec3 c=vec3(.047,.0005,.006)+vec3(.76,.005,.024)*(beat*.47+.09)*lit+vec3(.61,.156,.105)*gauze*lit;
 return vec4(c,gauze*.51+.36);
}
void forked_flame(float s,float v,float u,float x,float n,float m,out vec3 c,out float a){
 // Narrow at the foot, licking up, eaten away from the tip.
 // It splits into strands on its way up, so that no two sheets end in the same point.
 float fork=swell(vec3(v*6.5+seed*2.3+n*.8,s*3.4-u*6.,seed))+.5*swell(vec3(v*15.,s*7.-u*11.,seed*1.9));
 float heat=(1.-x)*1.12*(1.-s*.4)+n*.7+m*.2+fork*(.55+1.5*s)-s*.42;
 float body=smoothstep(.3,.7,heat)*smoothstep(0.,.1,s)*ebb(1.,.8,x)*ebb(1.,.82,s);
 float core=smoothstep(.7,1.15,heat);
 float life=smoothstep(0.,.16,u)*ebb(1.,.45,u);
 c=(mix(tint,tint*tint*.8,s*.75)*body*.95+mix(tint,vec3(1.),.24)*core*body*(1.-s*.6)*.9)*life;
 a=body*life*.42;
}
void cold_stream(float s,float v,float u,float x,out vec3 c,out float a){
 // Frost, venom and soul breath: a torn, clear stream that races outwards, dark in its folds, with threads of light
 // drawn along it and a narrow heart that breaks up on its way.
 float g=cloud(vec2(v*3.1+seed*4.,s*2.6-clock*4.2));
 float h=cloud(vec2(v*8.7+g*2.6,s*5.1-clock*6.8+seed));
 float k=cloud(vec2(v*23.+h*3.,s*7.3-clock*8.6));
 float there=smoothstep(0.,.34,(1.-x)*1.35-.2+(h-.5)*1.25+(g-.5)*.7-s*.34-u*1.4)*smoothstep(0.,.05,s)*ebb(1.,.8,s);
 float thread=filament(h*.55+k*.45-.5,13.,2.6);
 float mid=pow(max(1.-abs(v*2.-1.+(g-.5)*1.1)*(1.6+s*2.6),0.),2.)*(.35+.9*k);
 float most=max(max(tint.r,tint.g),max(tint.b,.001));
 vec3 hue=tint/most;
 float power=min(most,1.7);
 c=(hue*hue*(.05+.34*smoothstep(.45,.75,g*.5+h*.5))+mix(hue,vec3(1.),.3)*(thread*.75+mid*.8))*there*power;
 a=there*.42;
}
vec3 noise_axis(float s,float v,float u){
 return kind==0?vec3(v*6.5+seed,s*1.7+seed*3.1,seed)
  :kind==1?vec3(v*2.5+seed,s*2.-u*3.2,seed*1.7)
  :kind==2?vec3(s*8.+seed,v*1.3-u*2.4,seed)
  :vec3(v*2.9+seed,s*3.1-clock*5.5,seed);
}
float fire_tint(){
 float of_red=tint.g/max(tint.r,.01);
 return ebb(.6,.25,tint.b/max(tint.r,.01))*smoothstep(.07,.14,of_red)*ebb(.9,.7,of_red);
}
vec4 leading_edge(float s,float v,float u,vec2 screen){
 float ends=smoothstep(0.,.3,s)*ebb(1.,.7,s)*(1.-u);
 return cut_air(s*1.6,v,u*.6,seed,tint,ends,screen);
}
void fragment(){
 float s=at.x,v=at.y,u=gone;
 if(kind>3){
  vec4 q=silk(s,v)*(1.-u);
  ALBEDO=q.rgb;
  ALPHA=clamp(q.a,0.,1.);
 }else{
  float x=abs(v*2.-1.);
  vec3 q=noise_axis(s,v,u);
  float n=surge(q),m=swell(q*2.1);
  vec3 c;
  float a;
  // Fire alone has the colours of fire. Blood, venom, frost and soul breath keep their own.
  float flaming=fire_tint(),strong=clamp(tint.r,.35,1.25);
  if(kind==1&&flaming>.5){
   vec4 flow=vec4((v*2.-1.)*1.2+seed*5.1,s*2.1-clock*3.6-seed,s,v*2.-1.);
   vec3 t=tongue(flow,u,strong*smoothstep(0.,.12,u)*ebb(1.,.6,u));
   c=burning(t.x)*t.y*(1.-.7*t.z);
   a=min(t.y*.62,1.);
  }else if(kind==0){
   vec4 q=cut_air(s,v,u,seed,tint,smoothstep(0.,.5,1.-s-u*.35)*smoothstep(0.,.06,s),SCREEN_UV);
   c=q.rgb;
   a=q.a;
  }else if(kind==1){
   forked_flame(s,v,u,x,n,m,c,a);
  }else if(kind==2){
   vec4 q=leading_edge(s,v,u,SCREEN_UV);
   c=q.rgb*.8;
   a=q.a*.6;
  }else{
   // A hot heart inside a boiling, darkening sheath.
   // Only what is coloured like fire tears into strands: venom, frost and soul breath keep their body.
   float fiery=ebb(.6,.25,tint.b/max(tint.r,.01))*ebb(1.05,.8,tint.g/max(tint.r,.01));
   float strand=swell(vec3(v*6.+seed*2.3+n,s*4.-clock*4.6,seed))+.5*swell(vec3(v*14.,s*8.-clock*7.5,seed*1.9));
   float jet=(1.-x)*1.5+n*.72+m*.22-s*.22-u*1.5+fiery*(strand*(.7+.9*s)-.2-.25*s);
   float sheath=smoothstep(.3,.75,jet)*ebb(1.,.82,x)*ebb(1.,.86,s+n*.1)*smoothstep(0.,.04,s);
   float heart=smoothstep(.95,1.6,jet);
   vec3 skin=mix(tint,tint*tint*.62,fiery*.72*(1.-.6*heart));
   c=skin*sheath*sheath*.95+mix(tint,vec3(1.),mix(.38,.12,fiery))*heart*sheath*mix(1.05,.8,fiery);
   a=sheath*.62;
   if(flaming>.5)c=burning(jet*.95-.1)*sheath*strong;
   else{
    cold_stream(s,v,u,x,c,a);
   }
  }
  ALBEDO=c;
  ALPHA=a;
 }
}
