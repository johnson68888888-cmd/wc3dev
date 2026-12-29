// A sharp moving cutting edge with a broad dragged wake and much finer, fraying strands.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_add,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 tone;
varying vec4 state;
varying vec3 seed;
void vertex(){
 state=INSTANCE_CUSTOM;
 tone=COLOR.rgb;
 float j=VERTEX.z;
 float a=random2(vec2(j+state.z,7.2));
 float b=random2(vec2(j,1.77));
 float main_blade=1.-step(.5,j);
 float x=UV.x;
 float y=UV.y-.5;
 float t=state.x;
 float v=unit((t+.19-.058*b*(1.-main_blade))/.35);
 float angle=state.y*(mix(-1.48,1.61,smoothstep(.0,1.,v))-x*2.48);
 float r=1.+(a-.46)*.23*(1.-main_blade);
 float width=mix(.008+.023*b,.213,main_blade)*state.w*(1.12-x*.86);
 r+=width*y-.095*x*x;
 float band=(.023+.113*x)*sin(angle*3.+j*1.76)*(1.-main_blade);
 VERTEX=vec3(r*cos(angle),r*sin(angle),band+.032*y+.04*x);
 seed=vec3(a,b,main_blade);
}
void fragment(){
 float u=UV.x;
 float x=abs(UV.y*2.-1.);
 float alive=smoothstep(-.2,-.063,state.x)*(1.-smoothstep(.008,.432,state.x));
 float n=surf(vec2(4.61*u+seed.x*74.-state.x*4.31,UV.y*1.53+seed.y));
 float silk=pow(unit(1.-x),1.4);
 float rim=exp(-abs(UV.y-.817)*24.);
 float taper=(1.-smoothstep(.071,1.,u))*smoothstep(.0,.066,u);
 float power=(.61+smoothstep(.19,.75,n)*1.31)*alive*taper;
 ALBEDO=tone*(silk*.63+rim*2.79)+vec3(.91,.96,1.)*rim*seed.z*2.28;
 ALPHA=power*mix(.74,1.13,seed.z);
}
