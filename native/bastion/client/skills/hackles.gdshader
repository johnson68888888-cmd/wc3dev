// Curved cheek feathers, crest streamers and overlapping rows rooted in the neck and breast.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/vermillion.gdshaderinc"
#include "res://skills/gilt.gdshaderinc"
vec3 collar(float id,float u,float v,vec4 f){
 float index=id-24.;
 float j=mod(index,2.)*90.+floor(index*.5);
 float rump=step(180.,index);
 if(rump>.5)j=index-180.;
 float seed=random2(vec2(id,2.718));
 float row=floor(j/15.);
 float upper=step(6.,row);
 float t=mod(row,6.)/5.;
 float a=TAU*(mod(j,15.)+.47*row+.172*seed)/15.;
 vec2 d=vec2(cos(a),sin(a));
 float spread=(.142-.054*upper)*(.32+.89*pow(max(.0,sin(u*PI)),.73))*(1.-u*u);
 float reach=(.417+.21*seed-.192*upper);
 float lift=.024+.07*u+.067*sin(PI*u)+.033*(1.-v*v);
 float at=min(.993,.494+.513*t)-reach*u*.49;
 if(rump>.5)at=max(.0,.244+.462*t-reach*u*.528);
 vec2 radius=breast(at)+vec2(lift);
 vec2 rim=vec2(-d.y,d.x)*spread*v;
 vec3 p=torso(at)+vec3(radius*d+rim,.0);
 if(upper>.5){
  at=.298+t*.691-u*reach*.81;
  vec3 q=throat(at,f);
  p=q+vec3(d.x,.0,d.y)*(girth(at)+lift*.637)+vec3(rim.x,.0,rim.y);
  p.z-=u*.16*(.5-.5*d.y);
 }
 return p;
}
// Feathers below the throat bridge the two curved surfaces at the breastbone.
vec3 bib(float id,float u,float v,vec4 f){
 float i=id-114.;
 float j=floor(i/11.);
 float s=(mod(i,11.)+.374*sin(j*3.871))/10.-.5;
 float spread=.764-.079*j;
 float a=s*2.947;
 float seed=random2(vec2(i,1.174));
 float arch=sin(PI*u);
 float w=.113*(.61+.56*arch)*(1.-u*u);
 float h=.178+.143*j-u*(.364+.136*seed);
 float r=spread-.034+.073*arch+.021*(1.-v*v)-.192*max(-h,.0);
 vec3 p=vec3(.569*sin(a)*r,h,r*(.169+.34*cos(a))+.372);
 p.z+=.068*u+.06*j+(.043*sin(4.37*f.x)+.05)*j;
 p.xz+=vec2(cos(a),-sin(a))*w*v;
 return p;
}
vec3 whisker(float id,float u,float v,vec4 f){
 float k=floor((id-16.)*.5);
 float side=mod(id,2.)*2.-1.;
 float h=k*.11;
 float wave=sin(PI*u);
 vec3 p=vec3(.181,.148-h,.242)+u*vec3(.326,.351-1.81*h,-.95+.52*h);
 p+=vec3(.045*wave,.072*wave+.023*sin(f.x*5.31)*u,.029*wave);
 p+=vec3(.044*(1.-v*v),.079*v,.037*v)*(.36+.68*wave)*(1.-u*u);
 return face(p*vec3(side,1.,1.),f);
}
void vertex(){
 float id=VERTEX.z;
 float v=UV.y*2.-1.;
 float u=UV.x;
 vec4 f=INSTANCE_CUSTOM;
 float seed=random2(vec2(id,2.942));
 vec3 p;
 vec3 axis=vec3(.16,-.63,-.77);
 float gilt=smoothstep(.561,.94,seed);
 float blaze=.201+.263*seed;
 if(id<15.5){
  p=crest(id,u,v,f);
  axis=vec3(.0,.6,-.8);
  gilt=.847;
  blaze=.94;
 }else if(id<23.5){
  p=whisker(id,u,v,f);
  gilt=1.-.684*step(17.5,id);
  blaze=.741;
 }else{
  if(id>=114.&&id<158.)p=bib(id,u,v,f);
  else if(id>=158.&&id<188.)p=collar(id+46.,u,v,f);
  else p=collar(id-74.*step(188.,id)+30.*step(278.,id),u,v,f);
  gilt+=smoothstep(.241,.46,p.z)*smoothstep(.22,.692,p.y)*.529;
 }
 tint_red=COLOR.rgb;
 glint=mat3(VIEW_MATRIX)*vec3(.43,.85,.32);
 lie=normalize(mat3(MODELVIEW_MATRIX)*axis);
 silk=vec4(seed,gilt,blaze,f.x);
 VERTEX=p;
}
