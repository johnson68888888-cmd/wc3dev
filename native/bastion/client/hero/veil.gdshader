// Each instance is a seeded group of billboards. Their clock is game time even at half speed or pause.
shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
varying vec4 fx;
varying vec4 bit;
varying vec2 uv;
#include "res://world/terrain.gdshaderinc"
struct VeilParticle {
 float dist;
 float power;
 float y;
 float f;
 vec2 size;
};
VeilParticle particle_at(float m,float t,float phase,float r,float h,vec4 noise){
 float a=noise.x,b=noise.y,c=noise.z,d=noise.w;
 float dist=sqrt(b)*.82,power=1.,y=0.;
 float f=clamp(phase,0.,1.);
 vec2 size=vec2(1.);
 if(m<.5){
  f=fract(c+t*(.57+.97*b));
  float flicker=.75+.25*sin(9.*t+b*33.);
  size=vec2((.14+.24*c)*r,(.52+1.5*pow(d,3.))*h*flicker)*(.74+.55*(1.-dist));
  size*=.58+.42*sin(f*PI);
  y=size.y*.49;
  power=1.-smoothstep(.76,1.,phase);
 }else if(m<1.5){
  f=fract(t*(.33+b*.28)+d);
  y=h*(.13+f);
  dist+=f*.35;
  size=vec2(.16+.94*f)*min(3.,r)*(.64+.88*c);
  power=smoothstep(0.,.11,f)*(1.-f)*.33*smoothstep(0.,.61,t)*(1.-smoothstep(.72,1.,phase));
 }else if(m<2.5){
  f=fract(t*(.82+1.2*c)+b);
  float k=1.-f;
  dist=f*(.54+.63*d);
  y=h*(.14+3.72*k*f)*(.17+.98*a);
  size=vec2(.027+.042*c,.08+d*.1)*clamp(r*.37,.5,1.6);
  power=k*(1.-smoothstep(.51,1.,phase));
 }else if(m<3.5||m>4.5&&m<5.5){
  dist=(.21+.87*sqrt(b))*min(1.,sqrt(f*4.));
  y=h*(.15+c*f*.52)+r*(.057+.092*f);
  size=vec2(.18+.41*f,.18+.18*f)*r*(.64+d);
  power=sin(pow(f,.6)*PI)*(.39-.22*f);
 }else if(m<4.5||m>5.5&&m<6.5){
  f=fract(c+t*(.31+d*.55));
  dist*=1.-f*.37;
  y=h*f;
  size=vec2(.03+.13*d,.08+.17*d)*max(.31,sin(f*PI));
  power=(1.-smoothstep(.69,1.,phase))*sin(f*PI);
 }else if(m<7.5){
  f=fract(b+t*.69);
  dist=.44+.61*c;
  y=h*f*f;
  size=vec2(.22+d*.32,.23+c*.11)*r;
  power=sin(f*PI)*.32*(1.-smoothstep(.87,1.,phase));
 }else{
  dist*=.83;
  y=h*.5;
  size=vec2((.013+.069*d*d)*r,h*(.74+.43*b));
  power=sin(pow(max(.001,f),.44)*PI)*(.18+.37*c);
 }
 return VeilParticle(dist,power,y,f,size);
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 vec3 anchor=MODEL_MATRIX[3].xyz;
 float r=length(MODEL_MATRIX[0].xyz);
 float h=length(MODEL_MATRIX[1].xyz);
 float i=VERTEX.z;
 float m=fx.x,t=fx.y,phase=t/fx.z;
 float a=hash21(vec2(i+.1,fx.w+.21)),b=hash21(vec2(i*3.7,fx.w+42.9));
 float c=hash21(vec2(i*6.4,fx.w-8.2)),d=hash21(vec2(i+3.,fx.w*1.31));
 float theta=a*TAU;
 float turn=theta+(m>6.5&&m<7.5?t*4.3:0.);
 vec2 dir=vec2(sin(turn),cos(turn));
 VeilParticle part=particle_at(m,t,phase,r,h,vec4(a,b,c,d));
 vec3 p=anchor;
 p.xz+=dir*part.dist*r;
 float ground=terrain_at(p.xz);
 p.y=ground+part.y;
 if(m>0.5&&m<1.5)p.x+=part.f*.62;
 vec3 pos=(VIEW_MATRIX*vec4(p,1.)).xyz;
 pos.xy+=VERTEX.xy*part.size;
 VERTEX=pos;
 uv=UV;
 bit=vec4(a,b,part.power,part.f);
}
void fragment(){
 float m=fx.x,t=fx.y;
 float power=bit.z;
 if(power<=.001)discard;
 vec2 p=uv*2.-1.;
 float k=1.-dot(p,p);
 if(k<0.)discard;
 float a=0.;
 vec3 c=vec3(1.);
 float seed=bit.x*12.8;
 if(m<.5){
  vec2 w=vec2(p.x*1.46,uv.y*1.31-t*2.12)+seed;
  float slow=turbulence(w);
  float fast=grain(w*3.1+vec2(t*.2,-t*1.71));
  float foot=smoothstep(0.,.22,uv.y);
  float tongue=1.-abs(p.x+(slow-.5)*(.64+uv.y))*.99-uv.y*.88;
  float hot=tongue+(slow-.58)*1.04+(fast-.5)*.47;
  a=.86*foot*smoothstep(.15,.47,hot)*smoothstep(0.,.52,k);
  c=heat(hot*.78+.09*fast)*.81;
 }else if(m>1.5&&m<2.5||m>3.5&&m<4.5||m>5.5&&m<6.5){
  a=k*k;
  c=m<2.5?heat(1.-bit.w*.61)*2.8:(m<4.5?vec3(.61,2.35,4.3):vec3(4.8,2.99,.57));
 }else if(m>7.5){
  a=pow(max(0.,1.-abs(p.x)),3.)*smoothstep(.0,.21,k)*(1.-uv.y*.81);
  c=vec3(2.19,1.43,.55);
 }else{
  float n=turbulence(uv*3.2+vec2(seed,-t*.5));
  a=smoothstep(.05,.7,k+(n-.57)*1.21)*smoothstep(.0,.3,k);
  a*=smoothstep(.04,.37,uv.y);
  if(m<1.5)c=mix(vec3(.058,.049,.042),vec3(.79,.235,.051),pow(max(0.,1.-bit.w),4.))*(.41+n);
  else if(m<3.5)c=mix(vec3(.08,.24,.37),vec3(.71,1.12,1.42),n);
  else c=mix(vec3(.055,.036,.026),vec3(.48,.35,.21),n);
 }
 if (m>8.5) c=vec3(.58,1.98,.07);
 ALPHA=clamp(a*power,0.,1.);
 ALBEDO=c*ALPHA;
}
