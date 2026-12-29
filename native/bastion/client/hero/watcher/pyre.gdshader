// Fire standing on the ground: a wide low bed and a few tall tongues that lean, tear off and go out.
// fx: strength, age, seed, unused.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_front,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://hero/watcher/volume.gdshaderinc"
#include "res://hero/watcher/enter.gdshaderinc"
const int STEPS=22;
void fragment(){
 vec4 solid=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(depth_map,SCREEN_UV).r);
 vec3 way=spot-eye;
 float a,b;
 if(!passes(way,solid.z/solid.w/VERTEX.z,a,b))discard;
 float stride=(b-a)/float(STEPS);
 float metres=length(far)*stride;
 float t=fx.y+fx.z*.71;
 float at=a+stride*speck(FRAGCOORD.xy);
 vec3 light=vec3(0.);
 float left=1.;
 for(int i=0;i<STEPS&&left>.02;i++,at+=stride){
  vec3 p=eye+way*at;
  float h=p.y*.5+.5;
  float rr=dot(p.xz,p.xz);
  if(rr>1.)continue;
  vec3 w=CAMERA_POSITION_WORLD+far*at;
  float lean=(eddy(vec3(w.xz*.09,t*.16))-.5)*1.7*h*extent.y;
  w.xz+=lean*vec2(.8,.6);
  float stand=eddy(vec3(w.x*.37,t*.25,w.z*.37)+fx.z*.31);
  vec3 c=vec3(w.x*.78,w.y*.34-t*1.05,w.z*.78);
  float n=eddy(c);
  float m=eddy(c*vec3(2.4,2.1,2.4)+n*.35-vec3(0.,t*.6,0.));
  float f=n*.6+m*.4-.5;
  float top=(.12+1.2*smoothstep(.46,.78,stand))*(1.-rr)*fx.x;
  float v=top-h+f*(.5+2.1*h);
  float mass=smoothstep(0.,.17,v)*smoothstep(0.,.07,h);
  if(mass<.004)continue;
  float hot=unit(v*1.5+.2+f*.5-h*.3);
  float k=1.-exp(-mass*metres*4.2);
  light+=left*k*blaze(hot);
  left*=1.-k*.82;
 }
 ALBEDO=light;
 ALPHA=1.-left;
}
