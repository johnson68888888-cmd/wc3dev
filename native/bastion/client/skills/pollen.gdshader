// Stamens at the heart of the flower sway with the petals. The tallest ones cast off fine specks of pollen.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 hue;
varying float power;
void vertex(){
 float id=VERTEX.z;
 vec4 fx=INSTANCE_CUSTOM;
 float a=random2(vec2(id,fx.z));
 float b=random2(vec2(id,1.73));
 float c=random2(vec2(id,4.31));
 float u=UV.x;
 float ang=2.39996*id+.28*sin(fx.y*4.31+id+u);
 float h=(.089+.148*c)*fx.x;
 float r=(.029+.059*a)*u*u*fx.x;
 vec3 p=vec3(sin(ang)*r,u*h,cos(ang)*r);
 float bulb=smoothstep(.83,.92,u)*(1.-smoothstep(.94,1.,u));
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 float wide=.0011+.0017*b+bulb*.007;
 eye.x+=(UV.y-.5)*wide*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*eye;
 power=fx.w*(.21+1.55*bulb)*smoothstep(.0,.21,u);
 hue=COLOR.rgb*mix(vec3(1.71,.56,.057),vec3(4.7,2.73,.63),b);
}
void fragment(){
 ALBEDO=hue;
 ALPHA=power*(1.-pow(abs(UV.y*2.-1.),2.));
}
