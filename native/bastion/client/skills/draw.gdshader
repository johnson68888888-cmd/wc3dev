// A white cut sweeps across the blade plane. The two tips lag and curl forward as it meets the earth.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform bool warm=false;
varying vec3 tint;
varying vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float u=UV.x;
 float s=2.*u-1.;
 float w=2.*UV.y-1.;
 float t=fx.y;
 float pulse=smoothstep(-.063,.065,t);
 float drift=.051*vl(vec2(s*5.13,t*7.1));
 VERTEX=vec3(-.207*s*s+.19*(1.-abs(w))+.036*drift,
   w*(.044+.141*pulse)+.029*s+.091*s*s,s);
 VERTEX.y+=.018*(vl(vec2(t*9.1,s*3.7))-.5);
 tint=COLOR.rgb;
}
void fragment(){
 float t=fx.y;
 float w=abs(UV.y*2.-1.);
 float s=abs(UV.x*2.-1.);
 float v=surf(vec2(UV.x*7.-t*4.3,UV.y*2.37));
 float hair=pow(unit(1.-w),41.);
 float blue=exp(-6.1*w)*v;
 float streak=pow(unit(1.-abs(w-.38*v)),19.)*smoothstep(.41,.61,v);
 vec3 col=vec3(3.64,2.73,4.61)*hair+vec3(.94,.42,2.61)*(blue+.41*streak+.19*unit(1.-w)*v);
 if(warm)col=vec3(4.51,2.94,1.17)*hair+vec3(2.63,.597,.063)*(blue+.41*streak+.19*unit(1.-w)*v);
 ALBEDO=tint*col*fx.w;
 ALPHA=1.-smoothstep(.63,1.,s);
}
