// The dome of the shield tower: a skin of hexagons that bends what lies behind it, rings where it is struck,
// and goes to
// pieces from the last blow outward when it can bear no more.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_linear;
uniform float clock;
// How far it has closed from the top down, how far it is gone to pieces, the share it still bears, metres to its skin.
uniform vec4 life;
// Where each blow fell, and seconds since.
uniform vec4 dents[10];
varying vec3 own;
varying vec3 out_;
void vertex(){
 own=VERTEX;
 out_=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
// Distance to the edge of the hexagon that holds `p`, and its middle.
vec3 hexagon(vec2 p){
 vec2 s=vec2(1.,1.7320508);
 vec2 a=(fract(p/s)-.5)*s,b=(fract(p/s+.5)-.5)*s;
 vec2 near=dot(a,a)<dot(b,b)?a:b;
 vec2 q=abs(near);
 return vec3(.5-max(q.x,dot(q,vec2(.5,.8660254))),p-near);
}
void fragment(){
 vec3 n=normalize(own);
 // The ball is cut off at the ground and has no floor.
 if(n.y<.001)discard;
 // Seen from below its foot, a map that keeps every hexagon's shape.
 vec3 cell=hexagon(n.xz/(n.y+1.)*9.5);
 float pick=swell(vec3(cell.yz*3.7,1.))*.5+.5;
 if(1.-n.y+pick*.1>life.x*1.15)discard;
 float ring=0.,push=0.,last=9.;
 for(int k=0;k<10;k++){
  float age=dents[k].w;
  float far=acos(clamp(dot(n,dents[k].xyz),-1.,1.))*life.w;
  float wave=ebb(.75,0.,abs(far-age*8.5))*exp(-3.2*age);
  ring+=wave+ebb(1.9,.1,far)*exp(-6.*age)*1.6;
  push+=wave*sin((far-age*8.5)*5.);
  if(age<.75)last=min(last,far);
 }
 // Whole hexagons leave, those nearest the blow first.
 if(life.y>0.&&life.y*1.7-last/life.w*.5>pick)discard;
 vec3 side=normalize(out_);
 vec3 eye=(VIEW_MATRIX*vec4(side,0.)).xyz;
 float rim=rim_light(eye,VIEW);
 float seam=ebb(.055,.012,cell.x),bevel=ebb(.16,.02,cell.x);
 float weak=clamp(1.-life.z,0.,1.);
 float beat=swell(vec3(cell.yz*.5,clock*.7))*.5+.5;
 vec2 bend=vec2(eye.x,-eye.y)*(rim*.016+bevel*.007+push*.024);
 vec3 cool=mix(vec3(.1,.42,1.25),vec3(1.4,.36,.1),weak*weak);
 float edge_light=seam*(rim*.55+.1+beat*.1)+pow(rim,3.)*.5;
 float lit=edge_light+ring*(seam*1.3+bevel*.5+.22)+ebb(.1,0.,n.y)*.55+smoothstep(0.,.3,life.y)*.5;
 // Only where it truly bends does it cover what lies behind, so the battle's lights stay seen through it.
 float cover=smoothstep(.003,.014,length(bend));
 ALBEDO=textureLod(seen,SCREEN_UV+bend,0.).rgb*(1.-rim*.14)*cover+cool*lit;
 ALPHA=cover;
}
