// Specks of light with a tail along their own way. Kind 0 streams into a point, 1 rises off the ground, 2 flies apart,
// 3 climbs in a loose spiral round a body, 4 hangs in a slanting beam, 5 is blown outwards over the ground.
// fx: kind, age, seed, life.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec3 tone;
vec3 place(float lean,float kind,float u,float a,float b,float c,float d){
 float turn=TAU*a;
 vec3 dir=vec3(sin(turn),0.,cos(turn));
 if(kind<.5){
  float r=square(1.-u);
  dir=normalize(vec3(sin(turn+u*1.4),b*1.7-.75,cos(turn+u*1.4)));
  return dir*r*(.45+.55*c);
 }
 if(kind<1.5)return dir*sqrt(b)*.98+vec3(.03*sin(u*7.+d*9.),u*(.35+.65*c),.03*cos(u*6.+d*11.));
 if(kind<2.5){
  dir=normalize(vec3(dir.x,.12+1.1*b*b,dir.z));
  return dir*(1.-exp(-3.4*u))*(.12+.95*d*d+.2*a)-vec3(0.,.55*u*u,0.);
 }
 if(kind<4.5){
  // The box is as high as the beam, x and z lean with it.
  float y=.04+.75*b;
  return vec3(-.62*y*lean,y-.05*u,-.4*y*lean)+dir*sqrt(d)*.8+vec3(.1*sin(u*5.+a*9.),.03*sin(u*4.+c*20.),.1*cos(u*4.+b*9.));
 }
 if(kind<5.5){
  float away=.1+(.5+.45*d)*(1.-square(1.-u));
  return dir*away+vec3(0.,.12+.5*b*u*(1.-.6*u)+.05*sin(u*11.+a*30.),0.);
 }
 float r=.3+.7*b*(1.-.45*u);
 float spin=turn+u*(2.4+1.6*d);
 return vec3(sin(spin)*r,u*(.55+.5*c),cos(spin)*r);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float lean=length(MODEL_MATRIX[1].xyz)/length(MODEL_MATRIX[0].xyz);
 float id=VERTEX.z+fx.z*.71;
 float a=random2(vec2(id,3.1));
 float b=random2(vec2(id,.77));
 float c=random2(vec2(id,5.3));
 float d=random2(vec2(id,1.9));
 float span=.34+.42*d;
 float t=fx.y/fx.w;
 float u=unit((t-c*(1.-span))/span);
 vec3 p=place(lean,fx.x,u,a,b,c,d);
 vec3 q=place(lean,fx.x,max(0.,u-(fx.x==1.?.045:.075)),a,b,c,d);
 if(fx.x>.5&&fx.x!=4.){
  vec2 at=(MODEL_MATRIX*vec4(p.x,0.,p.z,1.)).xz;
  float lift=(textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
  p.y=max(p.y,.02)+lift;
  q.y=max(q.y,.01)+lift;
 }
 vec4 head=MODELVIEW_MATRIX*vec4(p,1.);
 vec4 tail=MODELVIEW_MATRIX*vec4(q,1.);
 vec2 dir=normalize(head.xy-tail.xy+vec2(1e-5,1e-5));
 float w=(.008+.024*d*d*d)*COLOR.a;
 vec4 at=mix(tail,head,UV.y);
 at.xy+=vec2(-dir.y,dir.x)*(UV.x-.5)*2.*w+dir*(UV.y-.5)*2.*w;
 POSITION=PROJECTION_MATRIX*at;
 float shine=windowed(u,.2)*(.55+.45*sin(fx.y*(9.+13.*a)+b*40.));
 tone=COLOR.rgb*shine;
}
void fragment(){
 float x=abs(UV.x*2.-1.);
 float core=square(unit(1.-x))*smoothstep(0.,.85,UV.y)*(1.-smoothstep(.92,1.,UV.y));
 ALBEDO=tone*core*2.4;
 ALPHA=1.;
}
