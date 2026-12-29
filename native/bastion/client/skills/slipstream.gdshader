// A continuous bundle of copper and cyan threads follows the actual outgoing and returning edge.
shader_type spatial;
render_mode fog_disabled,blend_add,cull_disabled,depth_draw_never,unshaded,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 tone;
varying vec2 seed;
varying float age;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j,f.w));
 float b=random2(vec2(j,1.1));
 float u=mix(f.x,f.y,UV.x);
 float radius=length(MODEL_MATRIX[0].xyz);
 vec3 p=MODEL_MATRIX[3].xyz+MODEL_MATRIX[2].xyz*UV.x;
 float phi=f.z*17.-10.8*u+TAU*b;
 vec3 off=vec3(sin(phi),cos(phi)*.43,cos(phi));
 float wide=1.-step(.5,j);
 float side=step(8.5,j);
 p+=off*((.047+.613*a+.111*side)*(1.-wide))*radius;
 vec4 v=VIEW_MATRIX*vec4(p,1.);
 v.y+=(UV.y-.5)*radius*(.017+.263*wide+.031*b+.144*side)*(1.-u*.73);
 POSITION=PROJECTION_MATRIX*v;
 seed=vec2(a,wide);
 age=u;
 tone=mix(COLOR.rgb,vec3(2.22,.713,.14),step(.78,b));
}
void fragment(){
 float n=surf(vec2(7.8*age+seed.x,UV.y+seed.x*14.));
 ALBEDO=tone*(.34+1.3*n);
 ALPHA=(1.-smoothstep(.12,1.,age))*windowed(UV.y,.39)*(.473-.274*seed.y);
}
