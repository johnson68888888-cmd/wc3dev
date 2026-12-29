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
 float s=(.174+.31*seed.z)*(1.-u);
 float age=t-s;
 vec3 p=drift(age,seed);
 vec3 side=normalize(vec3(p.x,.57*seed.y-.629,p.z));
 float w=.026+.073*seed.x*seed.x;
 p+=side*v*w*pow(unit(sin(PI*u)),.561);
 VERTEX=p;
 dye=COLOR.rgb;
 drift_data=vec4(f.w*windowed(t,.21)*smoothstep(.0,.19,age),seed.x,seed.z,f.y);
}

void fragment(){
 float w=UV.y*2.-1.;
 float u=UV.x;
 float y=abs(w);
 float grain=cloud(vec2(u*3.61-drift_data.w*2.69,w*5.31)+drift_data.yz*37.);
 float thread=abs(w+.23*sin(4.18*u+drift_data.y*5.));
 float cut=exp(-thread*43.)+.461*exp(-abs(w-.71)*73.);
 float soft=pow(unit(1.-y),2.47);
 float glint=pow(unit(grain+.28),3.);
 vec3 mist=vec3(.189,.761,.73)*(.56*soft*glint+.34*cut);
 vec3 highlight=vec3(.739,1.72,1.29)*cut*glint;
 ALBEDO=dye*(mist+highlight)*(.67+.91*drift_data.z);
 ALPHA=drift_data.x*windowed(u,.16)*u;
}
