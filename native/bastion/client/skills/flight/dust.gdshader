// Seeded, softly focused motes peel off the two outer edges. The front of the actor stays clear.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/flight/motion.gdshaderinc"
varying vec3 ink;
varying float sun;
void vertex(){
 vec4 m=INSTANCE_CUSTOM;
 float key=floor(COLOR.a);
 float id=VERTEX.z+.19*floor(fract(COLOR.a)*256.+.5);
 float s=sideOf(VERTEX.z);
 float a=random2(vec2(id,81.37));
 float b=random2(vec2(id,7.81));
 float c=random2(vec2(id,14.73));
 float d=random2(vec2(id,6.56));
 float life=fract(c+m.x*(.37+.267*a));
 float u=smoothstep(.0,1.,life);
 float w=.14+.96*sqrt(b);
 float y=.01+.79*a-.44*b;
 if(key>1.5&&key<2.5)y=-.016-.209*a+.823*u;
 if(key>4.5)y=.49+.23*a-.61*u;
 float pulse=impact(m.w);
 float angle=TAU*(c+.236*u);
 float radial=.19*u+.231*pulse;
 vec3 p=vec3(s*(w+.069*sin(m.x+24.*a)+radial*b),y,.16*d-.3*w);
 p+=vec3(.06*sin(angle),(.34*a-.136)*u,.142*cos(angle)*u);
 float star=step(3.5,key)*(1.-step(4.5,key));
 if(star>.5){
  float close=smoothstep(-1.21,-.038,m.w)*(1.-smoothstep(.0,1.14,m.w));
  p.xy=turn2(p.xy,close*(4.61+w*2.86));
  p*=1.-(.691+.21*c)*close;
  p.y+=.395*close;
  p.z-=.22*close;
 }
 if(star<.5){
  float merge=key>4.5?smoothstep(-1.31,-.046,m.w)*(1.-smoothstep(.04,1.28,m.w)):.0;
  vec4 before=m;
  before.x-=life*.324;
  before.w-=life*.19;
  p.x*=s;
  p=sail(p,before,.662,.36);
  p.x*=s;
  p*=1.-.91*merge;
  p.y+=.041*merge;
  p.z+=.71*merge;
 }
 p.y+=.05*sin(m.x*2.-1.91*w);
 p.z-=.15*u;
 float span=length(MODEL_MATRIX[0].xyz);
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 float size=(.009+.022*d*d+.023*step(.971,d))*span*(.83+.51*star);
 float scatter=step(2.5,key)*(1.-step(3.5,key));
 float veil=1.-.83*scatter*smoothstep(-1.07,-.48,m.w)*(1.-smoothstep(.22,1.14,m.w));
 eye.xy+=size*VERTEX.xy*(.86+.39*pulse);
 POSITION=PROJECTION_MATRIX*eye;
 sun=step(.953,d)*(.57+.43*sin(a*73.+m.x*3.81))*(.29+.71*star);
 float life_k=windowed(life,.26)*smoothstep(.24,.93,m.y);
 ink=COLOR.rgb*(.23+.69*c+1.31*pulse)*life_k*(.46+1.31*sun)*(.71+.42*star)*veil;
}
void fragment(){
 vec2 d=(UV-.5)*2.;
 float r=dot(d,d);
 float shine=exp(-12.41*r)+.19*exp(-4.73*r);
 float cross_light=exp(-abs(d.x*d.y)*119.)*exp(-r*3.97);
 ALBEDO=ink*(shine+sun*cross_light);
 ALPHA=1.;
}
