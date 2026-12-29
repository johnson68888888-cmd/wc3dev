// Three ranks of burning flight feathers hinge between the shoulder and the sampled outer wing joint.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,blend_mix;
#include "res://skills/furnace.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
varying vec4 pen;
varying vec3 dye;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float rank=mod(j,3.);
 float a=random2(vec2(j,4.27));
 float b=random2(vec2(.651,j));
 float t=f.w;
 float u=UV.x;
 float h=fract(floor(j/3.)*.618034+.13);
 float side=sign(f.z);
 vec3 shoulder=vec3(.21,.213,.473*side);
 vec3 hinge=mix(shoulder,f.xyz,h*.93);
 hinge.y+=.127*sin(PI*h)-.083*rank;
 float sweep=1.32+.637*b-.417*rank;
 vec3 end=vec3(-sweep,-.837+.72*h+.19*sin(t*7.-h*3.6),side*(.12+.91*h*h));
 vec3 p=hinge+end*u;
 p.y-=.217*sin(3.71*u+h*4.23+t*4.78)*u;
 p.z+=.176*sin(3.41*u+t*4.1+2.68*h)*u;
 float w=(.155+.117*a)*(UV.y-.5)*shape(u);
 p+=normalize(vec3(.4,.89,side*.71))*w*1.86;
 VERTEX=p;
 pen=vec4(a,b,t,rank);
 dye=COLOR.rgb;
}
void fragment(){
 float u=UV.x;
 float n=surf(vec2(u*3.73+pen.x*31.-pen.z*3.17,UV.y*.63+pen.y*17.));
 float hot=.147+.347*n+.178*pen.x+.069*pen.w+.23*u;
 vec3 quill=feather(UV,vec3(pen.xy,.441),.64);
 vec3 blaze=coals(hot)*vec3(.93,.68,.33)+quill*vec3(.52,.179,.016);
 ALBEDO=dye*blaze;
 ALPHA=windowed(UV.y,.124)*smoothstep(.0,.14,u)*(1.-smoothstep(.73,1.13,u+n*.17));
}
