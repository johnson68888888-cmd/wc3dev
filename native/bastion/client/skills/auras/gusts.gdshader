// Thin silk-like wakes shear into air. Wide and narrow eddies move at different rates.
shader_type spatial;
render_mode blend_add,unshaded,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/auras/breeze.gdshaderinc"
varying vec4 drift_data;
varying vec3 dye;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed=eddy(VERTEX.z,f.z);
 float u=UV.x;
 float v=UV.y*2.-1.;
 float t=passage(f.y,seed);
 float s=(.181+.339*seed.z)*(1.-u);
 float age=t-s;
 vec3 axis=axis_of_quill(age,seed);
 vec3 p=calamus(age,seed,length_of_quill(age,seed)*f.w,axis);
 vec3 left=normalize(cross(axis,vec3(.0,1.,.0)));
 vec3 outward=cross(axis,left);
 float twirl=.521*seed.x+1.92*s+.391*cos(7.81*u-f.y*2.83+seed.y*7.37);
 vec3 side=left*cos(twirl)+outward*sin(twirl);
 float w=.033+.091*seed.x*seed.x;
 float flutter=.062*sin(u*8.16-f.y*2.89+3.68*seed.x)*(1.-u);
 p+=side*(v*w+flutter)*pow(unit(sin(PI*u)),.561);
 VERTEX=p;
 dye=COLOR.rgb;
 drift_data=vec4(f.w*windowed(t,.21)*smoothstep(.0,.19,age),seed.x,seed.z,f.y);
}

void fragment(){
 float w=unit(UV.y)*2.-1.;
 float u=unit(UV.x);
 float y=abs(w);
 float grain=cloud(vec2(u*3.61-drift_data.w*2.69,w*5.31)+drift_data.yz*37.);
 float trail=surf(vec2(u*3.473-drift_data.w*1.69,w+drift_data.z*8.37));
 float thread=abs(w+.391*sin(5.18*u+drift_data.y*5.)+.167*(trail-.5));
 float cut=exp(-thread*31.)+.391*exp(-abs(w-.592-.33*(trail-.5))*51.);
 cut+=.361*exp(-abs(w+.677-.139*(grain-.6))*53.);
 float soft=pow(unit(1.-y),2.47);
 float glint=pow(unit(grain+.28),3.);
 vec3 mist=vec3(.146,.57,.61)*(.641*soft*glint+.27*cut+.071*soft*grain);
 vec3 highlight=vec3(.531,1.467,1.39)*cut*glint;
 ALBEDO=dye*(mist+highlight)*(.67+.91*drift_data.z);
 ALPHA=drift_data.x*windowed(u,.081)*sqrt(max(u,.0))*(.43+.831*trail);
}
