// What a falling stone drags along its bent path: fire torn off its flanks that narrows to rags, then soot that is left
// hanging. Nothing reaches the walls of the box, so it has no end of its own.
// fx: seconds since the stone landed, metres of the tail, seed, speed. dye: stone radius, heat, metres of
// the cap, soot.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_front,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://hero/watcher/volume.gdshaderinc"
#include "res://hero/watcher/enter.gdshaderinc"
uniform float bend=.014;
const int STEPS=26;
void fragment(){
 vec4 solid=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(depth_map,SCREEN_UV).r);
 vec3 way=spot-eye;
 float a,b;
 if(!passes(way,solid.z/solid.w/VERTEX.z,a,b))discard;
 float stride=(b-a)/float(STEPS);
 float metres=length(far)*stride;
 float rho=dye.r;
 float mid=bend*fx.y*fx.y*.5;
 float at=a+stride*speck(FRAGCOORD.xy);
 float left=1.;
 vec3 light=vec3(0.);
 for(int i=0;i<STEPS&&left>.02;i++,at+=stride){
  vec3 p=eye+way*at;
  float back=(1.-p.z)*extent.z-dye.b;
  float s=max(back,0.)/fx.y;
  if(s>=1.)continue;
  vec2 q=vec2(p.x*extent.x,p.y*extent.y+mid-bend*back*max(back,0.))/rho;
  if(dot(q,q)>5.3)continue;
  vec3 w=CAMERA_POSITION_WORLD+far*at;
  w.y-=fx.x*.8;
  // The pattern stays where the stone shed it and is drawn out along the way.
  vec3 c=(w-ahead*dot(w,ahead)*.72)/(rho+.12)*.36+fx.z*.137;
  float n=eddy(c);
  float m=eddy(c*2.5+n*.4-vec3(0.,fx.x*.8,0.));
  q+=(vec2(n,eddy(c.zxy+.41))-.5)*3.2*s;
  float r=length(q);
  if(back<0.)r=length(vec2(r,back/rho));
  float f=n*.55+m*.45-.5;
  float narrow=max(.04,1.22*pow(max(0.,1.-s/.62),.75));
  float fire=unit((1.-r/narrow)*1.2+f*(2.2+3.*s)-s*.5-fx.x*7.)*(1.-smoothstep(.45,.62,s));
  // The face of the stone stays bare: the fire closes only behind it.
  fire*=mix(.42*smoothstep(1.,1.12,r),1.,smoothstep(.35,1.5,back/rho));
  float wide=.75+1.1*s+fx.x*1.1;
  float soot_mask=unit((1.-r/wide)*1.1+f*3.4-.18-1.1*fx.x-.75*square(s));
  float soot=soot_mask*smoothstep(.16,.42,s)*(1.-smoothstep(.55,1.,s))*dye.a;
  float mass=fire*2.4+soot*.95;
  if(mass<.004)continue;
  float hot=fire*.95+f*1.3-s*.85;
  float lit=.5+1.5*unit(.35+(n-eddy(c+sunward*.09))*1.4);
  vec3 smoke=daylight(vec3(.085,.074,.068)*lit)+vec3(.4,.07,.006)*exp(-s*9.-fx.x*9.);
  vec3 body=(blaze(hot)*dye.g*fire*2.4+smoke*soot*.95)/mass;
  float k=1.-exp(-mass*metres/rho*1.2);
  light+=left*k*body;
  left*=1.-k;
 }
 ALBEDO=light;
 ALPHA=1.-left;
}
