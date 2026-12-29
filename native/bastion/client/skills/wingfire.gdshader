// Tongues are rooted at sampled points on the live surface, including when the wing tips fold or bank.
shader_type spatial;
render_mode blend_premul_alpha,cull_disabled,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform sampler2D sources:filter_nearest,repeat_disable;
uniform int width;
uniform int rows;
uniform vec3 centre;
varying vec3 tint;
varying vec4 flame;
vec3 point(int id,int at){
 return texelFetch(poses,ivec2(id%width,at*rows+id/width),0).xyz;
}
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 int id=int(texelFetch(sources,ivec2(int(j),0),0).x);
 vec3 anchor=mix(point(id,int(f.x)),point(id,int(f.x)+1),fract(f.x))-centre;
 float a=random2(vec2(j,.747));
 float b=random2(vec2(4.27,j));
 float u=UV.x;
 float n=vl(vec2(a*36.7,u*4.11-f.y*5.21));
 float w=(.078+.51*a)*(1.-u*.83)*(UV.y-.5);
 float v=(.347+1.06*b*b)*u*(.68+.64*n);
 vec3 trail=vec3(-v*1.19,.18*v+.437*v*v,sign(anchor.z)*v*.374);
 trail+=vec3(w*.67,w*cos(6.28*b),w*sin(6.28*b))+.361*u*(n-.5);
 VERTEX=anchor+trail;
 flame=vec4(f.y,a,b,n);
 tint=COLOR.rgb;
}
void fragment(){
 float n=surf(vec2(UV.x*3.7-flame.x*4.41+flame.z*8.,UV.y*.91+flame.y*21.));
 float side=abs(UV.y*2.-1.);
 float value=.576-.37*UV.x-.28*side+.781*(n-.31)+.127*flame.w;
 float k=smoothstep(.12,.58,value)*windowed(UV.y,.327)*(1.-smoothstep(.16,1.,UV.x));
 ALBEDO=tint*coals(value)*k;
 ALPHA=k;
}
