// A cut in the air: first a hair of white fire, then a mouth of nothing with one thin lip of white gold, and threads of
// fire that fall into it from outside. Instance: how much of it is drawn 0..1, half its height in metres, heat of the
// lip and of the hair.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
uniform float clock;
const float HALF=27.;
const float LICKS=11.;
// Smaller tears that run out of the great one: where along it -1..1, to which side, how far they lean, their
// length; and
// their half width in metres.
const vec4 TEARS[6]=vec4[](
 vec4(-.62,1.,.9,6.),vec4(-.34,-1.,-1.1,9.),vec4(-.1,1.,1.3,10.),
 vec4(.16,-1.,1.1,8.),vec4(.33,1.,-.9,7.5),vec4(.6,-1.,.9,6.)
);
const float WIDE[6]=float[](.42,.7,.8,.62,.55,.4);
varying flat vec4 run;
varying flat float seed;
void vertex(){
 run=INSTANCE_CUSTOM;
 seed=floor(fract(MODEL_MATRIX[3].x*.37)*61.);
}
float tears(float x,float v,float out_){
 float near=99.;
 float kink=swell(vec3(x*.5,v*.5,3.))*.5;
 for(int i=0;i<6;i++){
  vec4 q=TEARS[i];
  vec2 way=vec2(sin(q.z),cos(q.z)*q.y);
  vec2 p=vec2(x-HALF*q.x+kink,v+kink);
  float reach=max(out_*q.w,.01);
  float h=clamp(dot(p,way)/reach,0.,1.);
  near=min(near,length(p-h*reach*way)-pow(1.-h,.8)*WIDE[i]*out_);
 }
 return near;
}
void fragment(){
 float u=UV.x*2.-1.,x=u*HALF,gape=run.y,heat=run.z;
 float open=smoothstep(0.,.4,gape);
 // A hair to begin with; as it tears open it goes this way and that.
 float bends=swell(vec3(x*.17,seed,1.))*1.5+swell(vec3(x*.5,seed,2.))*.45;
 float v=(1.-UV.y*2.)*LICKS+bends*open;
 float side=v<0.?-1.:1.,high=abs(v);
 float taper=pow(max(1.-u*u,0.),1.2);
 // A blade made it: long smooth lips that heave a little, not alike.
 float heave=swell(vec3(x*.1,side*5.+seed,clock*.9));
 float nicks=swell(vec3(x*.6,side*9.+seed,clock*.6));
 float main=high-gape*taper*(heave*.24+nicks*.05+1.);
 float d=min(main,tears(x,v,smoothstep(.3,2.4,gape))+(1.-open)*9.);
 float hole=ebb(.04,-.04,d)*open;
 float slant=x+high*side*.25+swell(vec3(x*.2,high*.12,clock*.5))*1.2;
 float thread=surge(vec3(slant*1.5,high*.13+clock*2.6,side*6.))*.5+.5;
 float ends=smoothstep(0.,.1,taper);
 float beyond=max(d,0.);
 float falls=smoothstep(.5,.8,thread+exp(-beyond*.5)*.22)*exp(-beyond*.34)*ends*open*min(heat,1.2);
 // Past the lip they go out one after the other.
 float drowns=smoothstep(.5,.78,thread)*exp(-max(-d,0.)*1.1)*hole*heat;
 float lip=exp(-abs(d)*13.)*heat*ends*open;
 float shine=exp(-abs(d)*1.7)*heat*ends*open*.16;
 float hair=exp(-high*14.)*run.w*smoothstep(0.,.03,taper)*ebb(run.x+.02,run.x-.02,UV.x);
 ALBEDO=gold(falls)*falls*(1.-hole)+gold(drowns*.7)*drowns+vec3(3.2,2.2,1.)*lip+vec3(1.3,.42,.05)*shine*(1.-hole*.85)
  +vec3(3.4,3.,2.5)*hair;
 ALPHA=min(max(max(hole,falls*.8),max(hair,lip)),1.);
}
