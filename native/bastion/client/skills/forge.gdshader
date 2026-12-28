// The suspended blade is made of strands, with their own moving edges and a small crossguard.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec3 tint;
varying float col;
varying float live;
varying float pos;
varying float strut;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.23*fx.z;
 float a=random2(vec2(id,3.46));
 float b=random2(vec2(id,1.14));
 float c=random2(vec2(id,11.37));
 float d=random2(vec2(id,9.44));
 float e=random2(vec2(id,.48));
 float time=fx.y;
 float u=UV.x;
 float w=2.*UV.y-1.;
 bool guard=VERTEX.z>=89.;
 float phase=TAU*b;
 float start=fract(a+time*(.19+.21*e));
 bool main=VERTEX.z<8.;
 float h=main?u:mix(start*.73,1.,u);
 float v=main?1.:.71+.31*d;
 float angle=phase+time*2.81+h*2.;
 float ray=.096*(.41+a)*smoothstep(.0,.31,h)*(1.-.71*smoothstep(.77,.87,h));
 float detail=vl(vec2(h*4.-time*2.63,id))-.5;
 float flick=vl(vec2(h*10.1-time*6.14,e*15.))- .5;
 float curl=(.084*detail+.069*flick)*smoothstep(.0,.46,h);
 float width=.0021+.0062*c*c+.0043*detail;
 vec3 p=vec3(sin(angle)*ray+curl,h*v,cos(angle)*ray);
 if(main){
  p.xz*=.47;
  width*=1.17;
 }
 if(guard){
  p.x=(u-.5)*(.41+.267*a);
  p.y=.794+.091*(u-.5)-.064*pow(abs(2.*u-1.),1.6)+.021*(c-.5)+curl*.49;
  p.z=.035*(d-.5);
  p.y+=w*width;
  h=p.y;
 }else{
  p.x+=w*width;
 }
 VERTEX=p;
 tint=COLOR.rgb;
 live=fx.w*(main?1.:windowed(start,.17));
 col=.196+.59*d;
 pos=h;
 strut=guard?1.:0.;
}
void fragment(){
 float w=abs(2.*UV.y-1.);
 float n=cloud(vec2(14.*pos-fx.y*7.2,col*8.4));
 float visible=windowed(UV.x,.081)*(1.-smoothstep(.14,1.,w));
 float core=.34+.83*pow(unit(1.-w),2.);
 vec3 gold=mix(vec3(1.79,.064,.001),vec3(2.61,.515,.017),core);
 ALBEDO=gold*tint*col*live*((.134+1.46*n*n))*(.614+.044*strut);
 ALPHA=visible;
}
