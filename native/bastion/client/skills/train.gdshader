// Long forked tail streaming from the rump. Tips lag behind the breast, then fan out as the bird dives.
shader_type spatial;
render_mode cull_disabled,depth_draw_never,blend_premul_alpha,unshaded,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
varying vec4 state;
varying vec3 colour;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float t=f.y;
 float a=random2(vec2(j,1.73));
 float b=random2(vec2(j,2.37));
 float u=UV.x;
 float x=UV.y-.5;
 float plume=mod(j,7.)/3.-1.;
 float v=u*(.767+.271*a);
 float curl=sin(v*8.1-4.31*t+plume+4.14*a);
 float h=sin(v*PI);
 float s=2.04+1.41*(1.-abs(plume));
 float width=(.098+.417*b*b)*(.18+.82*sqrt(max(.0,h)));
 float ripple=.034*sin(7.1*u+2.41*b+t*7.3);
 vec3 p=vec3(-.671,.0,.113*plume);
 p.x-=s*v+.563*h+.29*v*curl;
 p.y-=.66*v+1.273*v*v+.497*curl*v;
 p.z+=plume*(1.04*h+2.43*v)+.513*v*sin(3.17*t-4.63*v+b*2.41);
 p+=vec3(.517,.82,.791)*width*(x+ripple);
 VERTEX=p;
 state=vec4(a,b,t,plume);
 colour=COLOR.rgb;
}
void fragment(){
 float x=abs(UV.y*2.-1.);
 float u=UV.x;
 float f=surf(vec2(u*7.3-state.z*4.+state.x*23.,UV.y*1.27+state.y*8.21));
 float light=.754+.39*f-.191*x-.266*u-.21*state.x;
 float streak=exp(-x*19.);
 float eye=length(vec2((u-.791)*9.,x));
 float mask=1.-smoothstep(.19,.91,x+u*.33-f*.43);
 float opacity=mask*windowed(UV.y,.26)*(1.-smoothstep(.72,1.,u))*.862;
 vec3 tone=coals(light)+vec3(1.72,.607,.127)*(streak+exp(-abs(eye-.46)*9.));
 ALBEDO=tone*colour*opacity;
 ALPHA=opacity;
}
