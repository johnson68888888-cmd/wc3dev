// Lit water beads. Emission time, velocity, ballistic age and mass are stable when the clock reverses.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/flow.gdshaderinc"
varying vec3 dye;
varying vec3 params;
vec3 split_drop(float path,float t,float u,float id,float phase,float rate,float d,float e,vec3 view_ray,
 inout float size,inout float power,out vec3 velocity){
 float v=.11+.89*d;
 float release=t-u/rate;
 vec3 q=eddy(phase,v,release,id,path);
 vec3 away=vec3(q.x,0.,q.z);
 vec3 spin=vec3(-q.z,0.,q.x);
 float whip=path<.5?.52:.82;
 velocity=(spin*.44+away*.26)*whip+vec3(0.,.23*e-.61*u,0.);
 if(path>1.5)velocity.y*=2.12;
 if(path>.5 && path<1.5){
  velocity.x+=.63*e;
  velocity.y+=.19*e;
  size*=1.31;
 }
 q+=u*velocity+vec3(0.,(path>1.5?.65:.31)*u*u,0.);
 velocity.y-=.025*u;
 power*=windowed(u,.19);
 power*=mix(.33,1.,smoothstep(-.53,.2,dot(normalize(away),view_ray)));
 if(path<.5)power*=windowed(fract(id*.3782+release*.47),.12);
 return q;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.27;
 float a=random2(vec2(id,3.21));
 float b=random2(vec2(id,71.9));
 float c=random2(vec2(id,108.77));
 float d=random2(vec2(id,191.46));
 float e=random2(vec2(id,.94));
 float t=fx.y;
 float phase=b*TAU;
 float path=fx.x;
 float rate=1.34+d*.88;
 float u=fract(a+t*rate);
 float mass=pow(c,4.);
 float size=.0017+.0024*e+.0084*mass;
 float power=fx.w;
 vec3 q;
 vec3 velocity;
 if(path<2.5){
  vec3 view_ray=normalize(CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz);
  q=split_drop(path,t,u,id,phase,rate,d,e,view_ray,size,power,velocity);
 }else if(path<3.5){
  q=jet(id,u,t,phase);
  float scatter=(.038+.117*c+.116*e)*pow(u,.74);
  vec3 g=normalize(inverse(mat3(MODEL_MATRIX))*vec3(.0,-1.,.0));
  q.y+=.18*c;
  vec3 spill=vec3(sin(phase),.0,cos(phase))*scatter;
  q+=spill+g*(.143+.22*d)*u*u;
  velocity=vec3(.0,-.81,.0)+spill+g*.29*u;
  size*=.56+.47*d;
  power*=windowed(u,.17);
 }else{
  float time=t-.18*d;
  float age=unit(time/(.34+.54*a));
  float r=(.36+e*.88)*age+.06;
  q=vec3(sin(phase)*r,3.78*age*(1.-age)*(.32+.68*c),cos(phase)*r);
  velocity=vec3(sin(phase),3.78*(1.-2.*age)*(.32+.68*c),cos(phase));
  power*=windowed(age,.12);
  size*=.62;
 }
 vec4 pos=MODELVIEW_MATRIX*vec4(q,1.);
 vec3 speed=mat3(MODELVIEW_MATRIX)*velocity;
 vec2 tangent=normalize(speed.xy+vec2(.0001));
 float radius=length(MODEL_MATRIX[0].xyz)*size;
 pos.xy+=vec2(-tangent.y,tangent.x)*VERTEX.x*radius+
 tangent*VERTEX.y*(radius+.004*length(speed.xy))*(1.+.65*e);
 POSITION=PROJECTION_MATRIX*pos;
 params=vec3(power,d,mass);
 dye=COLOR.rgb;
}
void fragment(){
 vec2 p=2.*UV-1.;
 float r=dot(p,p);
 float rim=smoothstep(.12,.91,r);
 float shine=pow(unit(1.-length(p-vec2(.16,.29))*.87),3.);
 vec3 col=mix(vec3(.033,.093,.124),vec3(.5,.79,.96),params.y*.61+.39*rim);
 ALBEDO=dye*(col+vec3(.91,1.13,1.43)*shine*1.94);
 ALPHA=params.x*(.69+.31*params.y)*(1.-smoothstep(.53,1.,r));
}
