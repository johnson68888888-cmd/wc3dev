// Airborne scale dust rolls through the wake at the height and position where it was released.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_mix,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/run.gdshaderinc"
varying vec4 flow;
varying vec3 colour;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.17*fx.z;
 float a=random2(vec2(id,1.71));
 float b=random2(vec2(id,3.69));
 float c=random2(vec2(id,2.74));
 float d=random2(vec2(id,7.31));
 float e=random2(vec2(id,9.19));
 float life=.411+.496*c;
 float age=fract(fx.y/life+a);
 float then=fx.y-age*life;
 float angle=TAU*e+age*(4.61+b*1.93);
 vec3 p=position_at(then,fx.w,MODEL_MATRIX);
 p+=wake(floor(b*5.),then,age);
 p.x+=.43*d*age+.091*sin(angle);
 p.y+=.146*cos(angle)+.34*age*(e-.27);
 p.z+=.27*(a-.5)+.39*age*sin(angle);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float span=(.183+.51*b+.74*age)*length(MODEL_MATRIX[0].xyz);
 at.xy+=span*vec2(1.41,.567+.54*d)*VERTEX.xy;
 POSITION=PROJECTION_MATRIX*at;
 float energy=active_at(then)*windowed(age,.27)*(.026+.032*b);
 vec2 dir=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)))*(2.*UV-1.);
 flow=vec4(dir*1.896+17.73*c,7.31*e+age*1.8,energy);
 colour=mix(vec3(.006,.072,.216),vec3(.089,.108,.277),b*b)*COLOR.rgb;
}
void fragment(){
 float r=length(UV*2.-1.);
 float n=field(flow.xyz);
 float m=field(flow.xyz*2.47+1.92*n);
 float curl=ridges(flow.xy*1.41+m*2.17+flow.z);
 float shear=field(flow.xyz*4.819+curl);
 float mass=smoothstep(.269,.733,.39*n+.41*m+.23*shear+.19*(curl-.57)+.34*(.53-r));
 ALBEDO=colour*(.203+.891*n+.36*m+.57*pow(curl,4.));
 ALPHA=flow.w*mass*(1.-smoothstep(.12,.97,r));
}
