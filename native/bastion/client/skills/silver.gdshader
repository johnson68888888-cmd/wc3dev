// Filaments peeled off the outline of a running reflection. The outermost filaments disappear first.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying vec3 tone;
varying vec2 seed;
void vertex(){
 f=INSTANCE_CUSTOM;
 // A head-on filament occupies a few pixels. Temper the bundle before it looks like a separate flare.
 vec3 axis=normalize(MODELVIEW_MATRIX[2].xyz);
 vec3 view=normalize(MODELVIEW_MATRIX[3].xyz);
 float lateral=length(cross(axis,view));
 tone=COLOR.rgb*(.066+.934*smoothstep(.093,.578,lateral));
 float id=VERTEX.z+f.w;
 float a=random2(vec2(id,3.7));
 float b=random2(vec2(id,11.4));
 float u=UV.x;
 float k=sin(PI*u);
 float bend=b*TAU+f.z*3.+k*2.-f.x*3.;
 vec2 off=vec2(sin(bend),cos(bend))*(.026+.721*a*a)*(.146+k*.59+.346*u);
 off.y+=(UV.y-.5)*(.012+.176*b*b*b)*(.253+u);
 off.x+=.079*k*sin(bend*2.+5.*u);
 VERTEX=vec3(off,u);
 seed=vec2(a,b);
}
void fragment(){
 float x=abs(UV.y-.5)*2.;
 float n=surf(vec2(UV.x*5.1-f.x*6.27+seed.x,seed.y*23.+UV.y*.76));
 ALBEDO=tone*(.71+1.31*n+.2*seed.y);
 ALPHA=f.y*.268*unit(1.-x*x)*windowed(UV.x,.14)*(.34+.51*n)*smoothstep(.13,.78,UV.x+.43*n);
}
