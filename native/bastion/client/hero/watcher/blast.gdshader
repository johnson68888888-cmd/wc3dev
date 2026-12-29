// A ball of burning gas that bursts out of the ground, tears open and rolls up as smoke. Without heat it is dust.
// fx: heat, age, seed, life. dye: colour of the smoke, its thickness.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_front,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://hero/watcher/volume.gdshaderinc"
#include "res://hero/watcher/enter.gdshaderinc"
const int STEPS=20;
void fragment(){
 vec4 solid=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(depth_map,SCREEN_UV).r);
 vec3 way=spot-eye;
 float a,b;
 if(!passes(way,solid.z/solid.w/VERTEX.z,a,b))discard;
 float stride=(b-a)/float(STEPS);
 float share=length(way)*stride;
 float t=fx.y;
 float u=t/fx.w;
 float rush=1.-exp(-t*(fx.x>0.?13.:6.));
 float ball=.2+.42*rush+.2*u;
 vec3 heart=vec3(0.,-.62+.26*rush+.42*u*(.4+.6*step(.01,fx.x)),0.);
 float cool=fx.x*exp(-t*3.1/fx.w);
 float gone=1.-smoothstep(.3,1.,u);
 float at=a+stride*speck(FRAGCOORD.xy);
 vec3 light=vec3(0.);
 float left=1.;
 for(int i=0;i<STEPS&&left>.02;i++,at+=stride){
  vec3 q=eye+way*at-heart;
  float r=length(q*vec3(1.,1.12,1.))/ball;
  if(r>1.75)continue;
  vec3 c=q/ball*(.5-.13*u)+fx.z*.173+vec3(0.,-.16*u,0.);
  float n=eddy(c);
  float m=eddy(c*2.71+n*.42+vec3(.0,-.33*u,.1*u));
  float f=n*.58+m*.42-.5;
  // The gas opens from the inside, so holes grow in it before it fades.
  float mass=unit((1.-r)*1.5+f*3.1-.55*u-.05)*gone;
  if(mass<.004)continue;
  float hot=cool*(1.-.45*r)+f*1.45*step(.01,fx.x)-.42*u;
  float lit=.5+1.75*unit(.33+(n-eddy(c+sunward*.075))*1.6)+.25*q.y;
  vec3 body=daylight(dye.rgb*lit);
  body=mix(body,blaze(hot),smoothstep(.05,.3,hot)*step(.01,fx.x));
  float k=1.-exp(-mass*share*9.*dye.a);
  light+=left*k*body;
  left*=1.-k;
 }
 ALBEDO=light;
 ALPHA=1.-left;
}
