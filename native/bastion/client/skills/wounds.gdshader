// Arterial threads grow from the mark to the limbs and unspool at the third stroke.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 ink;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j,1.39));
 float b=random2(vec2(7.,j));
 float phi=TAU*b;
 float t=max(.0,f.x-.23*a);
 float u=UV.x*min(1.,t*3.);
 float angle=phi+u*3.67+sin(u*16.4+j*7.1)*.146+.86*f.x;
 float r=.092+(.123+.23*a)*u+.1*sin(PI*u);
 float z=r*(.74+.41*b);
 float h=mix(-.46,.627,b)*u+.133*sin(PI*u)*cos(angle);
 float w=(.006+.011*a*a)*(UV.y-.5)*(1.-u*.74);
 VERTEX=vec3(cos(angle)*r,h+w,sin(angle)*z)*(.26+f.y*.87)*f.w;
 ink=vec4(mix(vec3(2.57,.012,.083),vec3(1.16,.021,1.93),a)*COLOR.rgb,(.451+.71*f.z)*f.w);
}
void fragment(){
 ALBEDO=ink.rgb;
 ALPHA=ink.a*(1.-smoothstep(.17,1.,UV.x))*windowed(UV.y,.39);
}
