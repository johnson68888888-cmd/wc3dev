// One leading blade, branching discharge paths, a turbulent dragon jet, or a tight projectile wake.
shader_type spatial;
render_mode cull_disabled,shadows_disabled,unshaded,depth_draw_never,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 event;
varying flat vec3 hue;
varying flat vec4 seeds;
varying vec2 trace;

vec2 arc(float x,float n,float t){
 vec2 p=vec2(x*10.7,n+floor(t*35.)*.132);
 vec2 drift=vec2(vl(p),vl(p+4.64))-.5;
 vec2 chop=vec2(vl(p*4.27),vl(p*4.27+3.))-.5;
 return (.673*drift+.34*chop)*smoothstep(.0,.17,min(x,1.-x));
}

void vertex(){
 event=INSTANCE_CUSTOM;
 hue=COLOR.rgb;
 float k=VERTEX.z;
 float a=random2(vec2(k,1.443));
 float b=random2(vec2(k,7.183));
 float c=random2(vec2(k,3.479));
 float core=1.-step(.5,k);
 seeds=vec4(a,b,c,core);
 float t=event.y;
 float x=UV.x*clamp(event.x,0.,1.);
 float r=length(MODEL_MATRIX[0].xyz);
 float w=mix(.013+.014*c,.213,core);
 float twist=k*2.39996+x*(1.09+1.38*a)+sin(3.95*x+4.*t);
 vec2 drift=vec2(cos(twist),sin(twist))*(1.-core)*(.087+.32*b)*sin(PI*x);
 if(event.w>.5 && event.w<1.5){
  drift=arc(x,13.,t)+arc(x,k*.721,t)*(1.-core)*(.54+c*1.74);
  w=mix(.019+.021*c,.187,core);
 }else if(event.w>1.5 && event.w<2.5){
  x*=.714+.281*b+.116*core;
  float spin=k*2.39996+x*(5.4+a*4.)-t*(7.+b*4.3);
  float u=smoothstep(.0,.41,x);
  vec2 wisps=vec2(cos(spin),sin(spin))*(.047+.598*a*a);
  drift=(1.-core)*mix(.17,1.,u)*wisps+arc(x,13.,t)*(.21+.239*x);
  w=mix(.134+.397*c,1.42,core)*(.31+.761*sqrt(x));
 }else if(event.w>2.5){
  drift*=.41;
  w*=1.4;
 }
 vec4 eye=MODELVIEW_MATRIX*vec4(drift,x,1.);
 vec2 chord=MODELVIEW_MATRIX[2].xy;
 vec2 edge=normalize(vec2(-chord.y,chord.x)+vec2(.0001));
 float taper=mix(.14,1.,pow(max(.0,sin(PI*x)),.478));
 if(event.w>1.5)taper=.66+.49*x;
 eye.xy+=edge*(UV.y-.5)*r*w*taper;
 POSITION=PROJECTION_MATRIX*eye;
 trace=vec2(x,(UV.y-.5)*2.);
}

void fragment(){
 float x=trace.x;
 float y=abs(trace.y);
 float core=seeds.w;
 float t=event.y;
 float grain=surf(vec2(x*8.-t*13.,trace.y*1.57+seeds.x*29.));
 float heat=exp(-y*4.6)+exp(-y*24.)*1.6;
 float strength=heat*mix(.38*grain,1.,core);
 float wind=clamp(1.-abs(event.x-x)*2.5,.0,1.);
 if(event.w>1.5 && event.w<2.5){
  float ribbon=surf(vec2(13.*x-25.*t,seeds.x*97.+trace.y*.76));
  strength=(1.-y*y)*smoothstep(.271,.82,ribbon*.74+grain*.362);
  strength*=mix(.417,1.28,core);
  strength+=heat*core*.47;
  strength*=1.-smoothstep(.436,1.,UV.x);
 }else if(event.w>2.5){
  strength*=wind*wind;
 }else if(event.w<.5){
  strength*=.54+.82*wind;
 }
 float cap=smoothstep(.0,.043,x)*(1.-smoothstep(.964,1.,x));
 vec3 hot=mix(hue,vec3(1.61),.48*core*exp(-12.*y));
 ALBEDO=hot*strength*event.z*cap;
 ALPHA=1.;
}
