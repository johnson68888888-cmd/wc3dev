// What a falling stone drags behind it: a sheath of fire torn off its face, then soot that stays where it was shed.
// fx: kind, seconds since the stone passed the head end, seed, speed. dye: stone radius, soot, heat, metres of the cap.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_front,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://hero/watcher/volume.gdshaderinc"
#include "res://hero/watcher/enter.gdshaderinc"
const int STEPS=20;
void fragment(){
 vec4 solid=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,texture(depth_map,SCREEN_UV).r,1.);
 vec3 way=spot-eye;
 float a,b;
 if(!passes(way,solid.z/solid.w/VERTEX.z,a,b))discard;
 float stride=(b-a)/float(STEPS);
 float metres=length(far)*stride;
 float rho=dye.r;
 float at=a+stride*speck(FRAGCOORD.xy);
 vec3 light=vec3(0.);
 float left=1.;
 for(int i=0;i<STEPS&&left>.02;i++,at+=stride){
  vec3 p=eye+way*at;
  vec3 w=CAMERA_POSITION_WORLD+far*at;
  float back=(1.-p.z)*extent.z-dye.a;
  float r=length(p.xy)*extent.x/rho;
  float tau=fx.y+max(back,0.)/fx.w;
  if(back<0.)r=length(vec2(r,back/rho));
  vec3 c=(w-ahead*dot(w,ahead)*.74)/rho*.23+fx.z*.137;
  float n=eddy(c);
  float m=eddy(c*2.63+n*.31-vec3(0.,fx.y*.9,0.));
  float f=n*.6+m*.4-.5;
  float burn=1.-smoothstep(.03,.17,tau);
  float jet=mix(1.34,.62,smoothstep(0.,.15,tau));
  float fire=unit((1.-r/jet)*1.25+f*2.4)*burn;
  // The face of the stone stays bare. The fire hugs its flanks and closes behind it.
  fire*=mix(.16+.5*smoothstep(.85,1.15,r),1.,smoothstep(.2,1.5,back/rho));
  float wide=1.05+3.1*sqrt(tau);
  float soot=unit((1.-r/wide)*1.1+f*2.7-.12)*smoothstep(.04,.13,tau)*exp(-tau*2.9)*dye.g;
  float mass=fire*2.6+soot*1.5;
  if(mass<.004)continue;
  float hot=fire*(.8-tau*3.1)+f*1.15;
  float lit=.55+1.5*unit(.35+n-eddy(c+sunward*.09));
  vec3 smoke=daylight(vec3(.105,.086,.075)*lit)+vec3(.62,.13,.012)*exp(-tau*13.);
  vec3 body=(blaze(hot)*dye.b*fire*2.6+smoke*soot*1.5)/mass;
  float k=1.-exp(-mass*metres/rho*1.15);
  light+=left*k*body;
  left*=1.-k;
 }
 ALBEDO=light;
 ALPHA=1.-left;
}
