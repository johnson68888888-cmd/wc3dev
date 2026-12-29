// The air behind an arrow of light: a burning thread, and torn hairs of light in a sleeve that opens and
// thins out. fx: tone, seconds since the arrow passed the head end, seed, speed. dye: colour, strength.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_front,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://hero/watcher/volume.gdshaderinc"
#include "res://hero/watcher/enter.gdshaderinc"
const int STEPS=24;
void fragment(){
 vec4 solid=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(depth_map,SCREEN_UV).r);
 vec3 way=spot-eye;
 float a,b;
 if(!passes(way,solid.z/solid.w/VERTEX.z,a,b))discard;
 float stride=(b-a)/float(STEPS);
 float metres=length(far)*stride/extent.x;
 float at=a+stride*speck(FRAGCOORD.xy);
 vec3 light=vec3(0.);
 float veil=0.;
 for(int i=0;i<STEPS;i++,at+=stride){
  vec3 p=eye+way*at;
  float back=(1.-p.z)*extent.z;
  float tau=fx.y+back/fx.w;
  // The torn air keeps its pattern while it opens, so threads part and thin out instead of sliding about.
  float open=.16+1.05*tau;
  vec3 c=vec3(p.xy/open*.62,back*.052/extent.x-tau*.15)+fx.z*.19;
  float n=eddy(c);
  vec2 q=p.xy+(vec2(n,eddy(c.yzx+.37))-.5)*tau*1.3;
  float r=length(q);
  float m=eddy(vec3(q/open*1.7,back*.085/extent.x)+n*.35+fx.z*.31);
  float past=smoothstep(.6,2.6,back/extent.x);
  float thread=exp(-square(r/(.03+.12*tau)))*exp(-tau*13.)*past;
  float shell=exp(-square(r/open*1.15))*smoothstep(.02,.4,r/open);
  float hair=pow(unit(1.-abs(m-.5)*19.),2.)*shell*exp(-tau*8.5)*past;
  float haze=smoothstep(.5,.78,n)*shell*exp(-tau*7.5)*past;
  float edge=1.-smoothstep(.75,1.,length(p.xy));
  light+=edge*metres*(vec3(4.6,3.,1.15)*thread*7.+dye.rgb*(hair*8.5+haze*.45));
  veil+=edge*metres*(haze*.12+hair*.6);
 }
 ALBEDO=light*dye.a;
 ALPHA=unit(veil*dye.a);
}
