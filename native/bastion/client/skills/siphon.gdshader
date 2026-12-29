// Viscous dark cores, wine-red translucent rims and smaller filaments breaking off under tension.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/artery.gdshaderinc"
varying vec3 dye;
varying vec4 pulse;
varying vec3 noise_at;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.w+3.9));
 float b=random2(vec2(id,51.8));
 float main=float(id<.5);
 float phase=UV.x;
 float u=mix(f.z,f.y,phase);
 float speed=(.37+.76*b);
 float th=id*2.3977+u*(6.73+8.66*a)+f.x*9.72*speed;
 float angle=UV.y*TAU;
 vec3 hub=artery(u,f);
 vec3 axis=normalize(artery(u+.003,f)-hub);
 vec3 radial=normalize(cross(axis,vec3(.37,.64,.0)));
 vec3 side=cross(axis,radial);
 vec3 outward=cos(angle)*radial+sin(angle)*side;
 float tip=pow(unit(phase),11.);
 float bulge=.87+.71*tip+.66*exp(-square((phase-.96)*28.));
 float start=smoothstep(.0,.129,f.y)*(1.-smoothstep(.731,1.,f.z));
 float split=(1.-main)*sin(PI*u)*(.027+.083*a)*speed;
 float size=mix(.0027+.011*b*b,.032,main)*bulge*density(u,f.x);
 float width=size*start*pow(unit(sin(PI*phase)),.26);
 VERTEX=hub+width*outward+split*(sin(th)*radial+cos(th)*side);
 NORMAL=outward;
 dye=COLOR.rgb;
 pulse=vec4(tip,main,b,u);
 noise_at=vec3(u*4.31-f.x*5.21,UV.y*3.29,f.w);
}
void fragment(){
 float ridge=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.4);
 float n=surf(noise_at.xy+noise_at.z);
 float hot=smoothstep(.48,.71,n);
 float k=pow(unit(.5+.5*cos((noise_at.x+noise_at.y*.06)*11.21)),7.);
 vec3 ichor=mix(vec3(.073,.00037,.003),vec3(.321,.002,.014),hot);
 vec3 light=vec3(1.93,.029,.016)*(.047+.76*ridge+.48*k+.17*hot);
 vec3 head=vec3(1.73,.041,.017)*pulse.x;
 ALBEDO=ichor;
 EMISSION=dye*(light*(.29+.82*pulse.y)+head+vec3(.381,.017,.007)*pulse.z);
 ROUGHNESS=.243;
 METALLIC=.271;
}
