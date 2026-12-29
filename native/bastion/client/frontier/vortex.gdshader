// Swirl the light at the centre of the portal.
shader_type spatial;
render_mode unshaded, cull_disabled, blend_premul_alpha, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform float clock;
uniform bool arcane;
uniform bool claimed;
void fragment(){
 vec2 p=UV*2.-1.;
 float r=length(p);
 float a=atan(p.y,p.x)+clock*.48;
 vec3 col;
 float alpha;
 if(arcane){
  float cap=length(vec2(p.x,min(0.,p.y+.51)*2.1));
  float rib=1.-smoothstep(.01,.11,abs(cap-.87));
  // Three depths of the same whirl turn at their own pace, so the arch opens onto a tunnel.
  vec2 q=vec2(p.x*.62,p.y-.06);
  float d=length(q);
  col=vec3(.012,.006,.045);
  for(int i=0;i<3;i++){
   float k=float(i);
   float turn=atan(q.y,q.x)+log(d+.045)*(1.9+k*.5)+clock*(.95-.24*k);
   vec2 ring=vec2(cos(turn),sin(turn))*(2.1+k*1.3);
   float mist=turbulence(ring+vec2(k*7.3,d*2.6+clock*(.5+.2*k)));
   float thread=pow(smoothstep(.42,.86,mist),1.7);
   col+=mix(vec3(.11,.045,.62),vec3(.5,.33,1.35),k*.5)*thread*(.95-.22*k)*smoothstep(.02,.4,d);
  }
  col+=vec3(.42,.5,1.5)*exp(-d*13.)*.8+rib*vec3(.4,.32,1.);
  alpha=(1.-smoothstep(.87,1.,cap))*(1.-smoothstep(.95,1.,p.y))*.94;
 }else{
  float f=a-3.65*r;
  float band=grain(vec2(cos(f),sin(f))*(8.2+4.*r)+vec2(0.,r*3.-clock*.28));
  float core=pow(min(1.,r),2.8);
  float shine=pow(max(0.,sin(f*9.+band*4.)),7.)*core;
  float edge=1.-smoothstep(.005,.1,abs(r-.937));
  col=mix(vec3(.005,.011,.048),vec3(.018,.15,.76),core)+vec3(.36,.76,1.)*(edge+shine*band);
  alpha=1.-smoothstep(.96,1.,r);
 }
 if(claimed)col*=1.8;
 ALBEDO=col*alpha;
 ALPHA=alpha;
}
