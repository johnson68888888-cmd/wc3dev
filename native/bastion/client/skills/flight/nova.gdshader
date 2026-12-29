// The three star streams shear into an accretion disc, brighten at the shared centre and expand past it.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled;
#include "res://skills/flight/motion.gdshaderinc"
varying vec4 tone;
varying vec4 line;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float u=UV.x;
 float v=UV.y*2.-1.;
 float a=random2(vec2(j+f.z,3.279));
 float b=random2(vec2(j,13.98));
 float c=random2(vec2(j,1.98));
 float t=f.x;
 float spark=f.y;
 float age=smoothstep(.0,.662,t);
 float gathered=smoothstep(-1.16,-.021,t);
 float spiral=1.-smoothstep(.124,.81,t);
 float flare=smoothstep(-.071,.0,t)*(1.-smoothstep(.043,.29,t));
 float speed=(.87+.36*b)*t;
 float radius=(.279+.641*a)*(1.+2.96*(1.-gathered)+1.64*age);
 float phase=j*2.39996+speed*6.246+u*(1.573+3.28*c);
 float r=radius*(1.-.57*u)+v*(.011+.028*b*b)*sin(PI*u);
 vec3 p=vec3(cos(phase)*r,sin(phase)*r,(.16-.32*a)*sin(phase*2.97));
 p.yz=turn2(p.yz,.427+2.34*b);
 p.xy=turn2(p.xy,.49+1.071*c);
 float power=unit(1.44*gathered)*spiral*(.33+.61*a+.92*spark);
 float ray=step(.741,b);
 if(ray>.5){
  float theta=j*2.39996+.343*t;
  vec3 dir=vec3(cos(theta),sin(theta),c-.5);
  float far=(.41+.81*a*a)*(.87+.71*flare)+1.76*age;
  p=normalize(dir)*mix(.021+.87*age,far,u);
  p.xy+=vec2(-dir.y,dir.x)*v*(.012+.013*a)*sin(PI*u);
  power*=2.19*flare+(.79-.79*age)*gathered;
 }
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 if(j<.5){
  float size=length(MODEL_MATRIX[1].xyz);
  eye=MODELVIEW_MATRIX[3];
  eye.xy+=vec2(u-.5,v*.5)*size*(1.343+1.614*flare);
  power=spark*1.69+flare*.63;
 }
 POSITION=PROJECTION_MATRIX*eye;
 tone=vec4(COLOR.rgb,power);
 line=vec4(a,j,c,t);
}
void fragment(){
 vec2 d=UV*2.-1.;
 float n=cloud(vec2(4.96*UV.x-4.81*line.w,3.61*line.x));
 vec3 paint=mix(vec3(.016,.527,2.913),vec3(1.653,.151,1.839),line.z);
 float w=windowed(UV.x,.29)*(1.-d.y*d.y)*(.263+.919*n);
 if(line.y<.5){
  float r=length(d);
  float glare=exp(-abs(d.y)*219.)*exp(-abs(d.x)*3.41);
  float core=exp(-r*r*91.);
  w=unit(core+.296*glare)+.347*exp(-r*4.32);
  paint=vec3(.691,.563,2.71)+vec3(2.41,2.714,1.88)*core;
 }
 ALBEDO=tone.rgb*paint;
 ALPHA=w*tone.a;
}
