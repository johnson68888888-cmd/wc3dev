// Ash, pollen, snow and sparks have distinct paths. Compact luminous cores sit inside soft, low-energy haloes.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec3 hue;
varying vec3 glow;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int k=int(fx.x+.5);
 float id=VERTEX.z+fx.z*.371;
 float a=random2(vec2(id,17.37));
 float b=random2(vec2(id,3.36));
 float c=random2(vec2(id,.91));
 float h=random2(vec2(id,19.14));
 float t=fx.y;
 float speed=k==4?.95:.293;
 float u=fract(a+t*(.72+c*.81)*speed);
 float spin=k==5?2.69:k==7?1.14:.54;
 float angle=h*TAU+u*spin+.17*sin(t*2.47+b*11.1);
 float width=.008+.041*pow(c,4.);
 float r=.19+.69*sqrt(b);
 float up=u*(.32+1.24*h*h);
 float stretch=1.;
 vec3 base=vec3(0.);
 if(k==2){
  up=(1.-u)*(.43+.641*b);
  angle+=u*1.91;
  r=.628+.25*b+.057*u;
 }else if(k==3){
  vec3 vent;
  base=fissure(mod(VERTEX.z,17.),fx.z,MODEL_MATRIX,vent);
  u=unit((t-.043-.344*a-.087*vent.x)*(1.39+.84*h));
  angle+=u*.71;
  r=(.034+.14*b)*u;
  base.xz+=vec2(base.z+.3*base.x,.3*base.z-base.x)*.382*u;
  up=u*(1.58-u)*(.217+.983*h);
  stretch=1.31+1.16*(1.-u);
  t*=1.6;
 }else if(k==4){
  up=u*(1.-u)*(.52+1.67*h);
  r*=.37+.73*u;
 }else if(k==5){
  up=u*(.34+.75*b);
  angle+=u*1.74;
 }else if(k==6){
  up=.65*u*u+.236*sin(u*PI);
  r*=1.-u;
 }else if(k==7){
  r*=.47+u*.6;
  up*=.736;
 }else if(k==0){
  stretch=1.68;
  up*=.83;
 }
 vec3 p=base+radius_at(angle)*r;
 p.y+=up+.02;
 float phase=.46+.54*square(cos(c*17.1+t*(3.1+b*2.7)));
 vec2 uv=(UV-.5)*2.;
 vec4 view=MODELVIEW_MATRIX*vec4(p,1.);
 if(k==3){
  vec3 world=terrain_space(p,MODEL_MATRIX);
  view=VIEW_MATRIX*vec4(world,1.);
  fx.w*=open_ground(world.xz,MODEL_MATRIX);
 }
 float metre=length(MODEL_MATRIX[0].xyz);
 float pixel=max(.0,-view.z)/max(.001,abs(PROJECTION_MATRIX[1].y)*VIEWPORT_SIZE.y*.5);
 float size=width*metre;
 float visible=min(1.,size/max(.00001,pixel*2.8));
 view.xy+=uv*max(size,pixel*2.8)*vec2(1.,stretch);
 VERTEX=p;
 POSITION=PROJECTION_MATRIX*view;
 float gleam=k==0||k==2?1.:(k==1||k==5?.37:.0);
 float dim=k==3?.736:k==0?.93:k==2?.66:k==6?.334:.54;
 glow=vec3(fx.w*phase*windowed(u,.17)*visible*dim,c,gleam);
 hue=COLOR.rgb*aura_hue(k);
}
void fragment(){
 vec2 p=abs(UV*2.-1.);
 float d=dot(p,p);
 float core=exp(-d*87.);
 float halo=exp(-d*5.37);
 float ray=exp(-min(p.x,p.y)*72.)*exp(-d*5.61)*smoothstep(.83,1.,glow.y)*glow.z;
 ALBEDO=hue*glow.x*(2.94*core+.156*halo+1.37*ray);
 ALPHA=1.-smoothstep(.63,1.,d);
}
