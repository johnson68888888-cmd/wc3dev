// A few star reflections on a thousand ballistic pinpricks thrown from the edge.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled,blend_add;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/slash.gdshaderinc"
varying vec3 dye;
varying float strength;
varying float star;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float id=VERTEX.z+fx.z*1.76+fx.x*5.65;
 float u=random2(vec2(id,1.78));
 float b=random2(vec2(id,51.44));
 float c=random2(vec2(id,4.61));
 float d=random2(vec2(id,16.67));
 float e=random2(vec2(id,.79));
 float w=b<.5?-1.:1.;
 float a=blade_angle(u,fx.x,t);
 star=step(fx.w,.0);
 float radius=length(MODEL_MATRIX[0].xyz);
 vec3 p=arc_point(a,fx.x,u,w);
 float scale_by=radius*(.0043+.0134*pow(c,5.));
 float op=smoothstep(.0,.018,carved(t)-u);
 float k=abs(fx.w);
 vec3 tang=vec3(cos(a),0.,-sin(a));
 if(star>.5){
  scale_by=radius*(.102+.131*b);
  op*=.039+1.31*pow(unit(.5+.5*cos(14.*t+21.*e)),14.);
 }else{
  float released=t-mix(swing.x,swing.y,u)-d*.91;
  float time=max(0.,released);
  float g=time*1.87;
  if(c<.43){
   g*=.87;
   scale_by*=.73;
   op*=.7+.82*e;
  }
  vec3 v=vec3(sin(a),0.,cos(a))*(.074+.17*d)+tang*(.21+.32*b);
  v.y=.22+.51*e;
  p+=v*g;
  p.y-=1.12*g*g;
  float floating=smoothstep(.0,.044,p.y);
  op*=smoothstep(-.124,.083,released)*floating;
 }
 vec4 pos=MODELVIEW_MATRIX*vec4(p,1.);
 vec3 spin=mat3(MODELVIEW_MATRIX)*tang;
 vec2 axis=normalize(spin.xy+vec2(.0001));
 vec2 part=axis*VERTEX.x*(1.+2.61*pow(b,3.))+vec2(-axis.y,axis.x)*VERTEX.y;
 pos.xy+=scale_by*mix(part,VERTEX.xy,star);
 POSITION=PROJECTION_MATRIX*pos;
 strength=op*(star>.5?k*4.17:mix(.16,1.14,k)*(.52+1.21*e));
 dye=COLOR.rgb;
}
void fragment(){
 vec2 p=abs(2.*UV-1.);
 float r=length(p);
 float v=unit(1.-r*r);
 if(star>.5){
  v=.42*exp(-r*5.8)+exp(-r*17.3)*1.21;
  v+=.64*exp(-min(p.x,p.y)*38.-r*3.)+.31*exp(-abs(p.x-p.y)*49.-r*7.1);
 }
 ALBEDO=dye*vec3(.58,.81,1.03)*strength*v;
 ALPHA=1.-smoothstep(.71,1.,r);
}
