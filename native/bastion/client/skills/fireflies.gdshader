// Seeded dust in rising heat, spiral flows, falling glints and showers of sparks.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 chroma;
varying float star;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.771;
 float a=random2(vec2(id,3.17));
 float b=random2(vec2(id,9.84));
 float c=random2(vec2(id,7.93));
 float d=random2(vec2(id,1.59));
 float e=random2(vec2(id,8.03));
 float u=unit((fx.w-.55*d)/(.19+.26*c));
 float angle=a*TAU;
 float r=.116+.916*sqrt(b);
 float h=u*(.23+.81*e);
 float speed=.01;
 if(fx.x<.5){
  angle+=u*(1.1+e)+.16*sin(7.*u+id);
  r*=.41+.53*u+.14*sin(5.*u+id);
  h+=.046*sin(7.*u+id);
 }else if(fx.x<1.5 || fx.x>3.5){
  angle-=u*(4.2+2.1*e);
  r*=(1.-u)*(.71+.49*e);
  h=u*(.8+.41*c)+.14*e;
  speed=.24;
 }else if(fx.x<2.5){
  h=(.23+.77*e)*(1.-u*u);
  r*=.67+.42*u;
  angle+=.23*u;
  speed=.19;
 }else{
  h=.031+4.*u*(1.-u)*(.17+.94*e*e);
  r*=.24+.83*(1.-square(1.-u));
  speed=.29;
 }
 vec3 p=vec3(cos(angle)*r,h,sin(angle)*r);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float flare=pow(unit(sin(id*78.4+fx.y*8.46)),8.);
 float w=(.0018+.0097*pow(c,6.))*(1.+flare*.98);
 vec2 drift=vec2(cos(angle),sin(angle))*r;
 vec3 dir=vec3(drift.x,.38,drift.y);
 if(fx.x==1. || fx.x>3.5)dir=vec3(drift.y,.23,-drift.x);
 if(fx.x==2.)dir=vec3(.11*drift.x,-1.,.11*drift.y);
 if(fx.x==3.)dir.y=1.-2.*u;
 vec2 line=normalize((MODELVIEW_MATRIX*vec4(dir,0.)).xy+.00001);
 float scale=length(MODEL_MATRIX[0].xyz);
 float veil=1.;
 if(fx.x>3.5){
  vec3 well=(MODELVIEW_MATRIX*vec4(.0,1.,.0,1.)).xyz;
  vec2 offset=at.xy*(well.z/min(-.01,at.z))-well.xy;
  veil=smoothstep(.205,.271,length(offset)/scale);
  w*=.76;
 }
 float size=scale*w;
 at.xy+=size*(vec2(-line.y,line.x)*VERTEX.x+line*VERTEX.y*(1.+speed*13.));
 POSITION=PROJECTION_MATRIX*at;
 star=step(.94,c)*flare;
 chroma=mix(COLOR.rgb,vec3(1.81,1.36,.93),e*e*.83)*(1.+flare*3.53)*windowed(u,.24)*veil;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float r=dot(p,p);
 float ray=pow(unit(1.-abs(p.x*p.y)*9.),6.)*star;
 ALBEDO=chroma;
 ALPHA=unit(1.-r)*(exp(-r*4.)*1.79+.32+ray);
}
