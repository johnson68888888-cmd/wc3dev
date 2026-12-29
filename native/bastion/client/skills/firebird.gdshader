// The beak has two overlapping hooked halves. Eyelids, gold rims, irises and pupils sit on the skull.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/vermillion.gdshaderinc"
varying flat float bone;
varying vec3 hue;
varying vec3 sunward;
vec3 beak(float i,float u,vec2 d,vec4 f){
 float top=1.-step(3.5,i);
 float gape=(.011+.032*smoothstep(.33,.946,sin(f.x*6.91)))*u*(1.-top);
 float side=top*2.-1.;
 float taper=1.-pow(u,1.76);
 float w=(.128+.031*top)*taper;
 float hook=top*u*u*u*u*.181;
 float h=.011+.082*top+.047*(1.-top);
 float y=-.071+.041*sin(u*PI)-hook-gape+side*h*(d.y+.89)*taper;
 return face(vec3(d.x*w,y,.102+u*(.383+.117*top)),f);
}
vec3 eyes(float i,float u,vec2 d,vec4 f){
 float k=floor((i-5.)*.5);
 float side=mod(i,2.)*2.-1.;
 float a=cos(PI*u);
 float b=sin(PI*u);
 vec3 p=vec3(.191+.016*k,.039,.135+.013*k);
 float rim=1.-step(.5,k);
 float w=1.-.186*k;
 vec3 orb=vec3(.052*d.x*b*w,.055*d.y*b*w,.096*a*w);
 if(k>3.5)orb=vec3(.017*b*d.x,.017*b*d.y+.013,.018*a+.017);
 if(k<.5)orb+=vec3(-.096*a*a,-.047*a,-.103*a*a)*rim;
 p+=vec3(.859*orb.x-.519*orb.z,orb.y,.519*orb.x+.859*orb.z);
 return face(p*vec3(side,1.,1.),f);
}
vec3 claws(float i,float u,vec2 d,vec4 f){
 float side=mod(i,2.)*2.-1.;
 float toe=step(16.5,i);
 vec3 p=vec3(side*.191,-.333,-.121);
 if(toe>.5)p+=vec3(side*.083,-.498,-.241)+vec3(0.,.059*sin(u*PI)-.048*u*u,.33*u);
 else p+=vec3(side*.083,-.498,-.241)*u;
 float r=mix(.117-.058*u,.064*(1.-u),toe);
 p.x+=d.x*r;
 p.yz+=mix(vec2(-.47,.891),vec2(1.,-.09),toe)*d.y*r;
 p.y+=f.z*.2;
 return p;
}
void vertex(){
 float i=VERTEX.z;
 vec4 f=INSTANCE_CUSTOM;
 float u=UV.x;
 vec2 d=vec2(cos(UV.y*TAU),sin(UV.y*TAU));
 vec3 p;
 if(i<.5)p=torso(u)+vec3(breast(u)*d,.0);
 else if(i<1.5)p=throat(u,f)+girth(u)*vec3(d.x,.0,d.y);
 else if(i<2.5){
  float r=sin(u*PI);
  p=face(vec3(.261*d.x*r,.245*d.y*r,.321*cos(u*PI)),f);
 }else if(i<4.5)p=beak(i,u,d,f);
 else if(i<14.5)p=eyes(i,u,d,f);
 else p=claws(i,u,d,f);
 VERTEX=p;
 bone=i;
 hue=COLOR.rgb;
 sunward=mat3(VIEW_MATRIX)*vec3(.521,.717,.462);
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 float lit=.32+.68*unit(dot(NORMAL,sunward));
 float gleam=pow(unit(dot(NORMAL,normalize(VIEW+sunward))),13.);
 float grain=cloud(UV*vec2(7.,31.));
 float luster=grain*.183+.13*lit+.574*gleam;
 vec3 plumage=mix(vec3(.079,.002,.008),vec3(.83,.074,.006),unit(lit*.766+grain*.247));
 vec3 gold=mix(vec3(.791,.205,.008),vec3(3.12,1.812,.38),luster);
 float metal=.13;
 float glow=.23;
 if(bone>2.5){
  plumage=gold;
  metal=.69;
  glow=.38;
  if(bone<4.5)plumage*=.49+.51*smoothstep(.31,.83,UV.x);
  else if(bone<14.5){
   float eye=floor((bone-5.)*.5);
   if(eye<.5||abs(eye-3.)<.5)plumage=vec3(.024,.002,.012);
   if(abs(eye-2.)<.5)plumage=vec3(1.93,.777,.073);
   if(eye>3.5)plumage=vec3(2.7,2.37,1.7);
   glow=1.;
  }
 }
 ALBEDO=plumage*.497*hue;
 METALLIC=metal;
 ROUGHNESS=.47-.16*metal;
 SPECULAR=.103;
 EMISSION=plumage*hue*glow;
}
