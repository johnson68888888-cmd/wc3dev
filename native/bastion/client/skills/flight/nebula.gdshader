// Starlight flows through three curved veils. A different layer of stars moves behind each fold.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://skills/flight/veil.gdshaderinc"
varying flat vec4 fx;
varying vec3 dye;
varying vec3 sky;
varying vec3 edge;
vec3 dust(vec2 at,float t,float seed){
 vec2 cell=floor(at);
 float p=random2(cell+seed);
 float q=random2(cell.yx+seed*3.713);
 vec2 dist=fract(at)-vec2(.23+.54*p,.22+.56*q);
 float radius=length(dist);
 float small=.021+.031*q;
 float bright=smoothstep(.676,.997,p);
 float rays=exp(-min(abs(dist.x),abs(dist.y))*77.)*exp(-radius*9.)*step(.948,p);
 float flicker=.71+.29*sin(t*(1.+2.45*q)+456.*p);
 float k=exp(-radius/small)+.897*rays;
 return mix(vec3(.41,1.21,2.61),vec3(2.73,1.63,1.14),q)*k*bright*flicker;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float l=floor(id*.5);
 float side=sideOf(id);
 float u=UV.x;
 float v=UV.y;
 float w=v*2.-1.;
 float t=fx.x;
 float collapse=smoothstep(-1.01,-.016,fx.w)*(1.-smoothstep(.018,.91,fx.w));
 float seed=side*.83+l*4.81;
 vec2 coord;
 vec3 p=stardust(UV,l,fx,coord);
 float spiral=collapse*(u*5.84+1.49+side*(t-10.)*3.1);
 p.xy=turn2(p.xy,spiral);
 p*=mix(1.,.204+.041*l,collapse);
 p.y+=.395*collapse+.116*sin(PI*collapse);
 p.z-=.23*collapse;
 float born=smoothstep(.01,.64,fx.y-.098*l);
 VERTEX=clearance(p*vec3(side,1.,1.)*(.018+.982*born),MODEL_MATRIX);
 sky=vec3(1.81*coord.x+.211*l*side,coord.y+.074*l,seed);
 edge=vec3(w,collapse,born);
 dye=COLOR.rgb;
}
void fragment(){
 float t=fx.x;
 float u=UV.x;
 float h=edge.x;
 vec2 base=sky.xy;
 float n=cloud(base*3.82+vec2(-.56*t,sky.z));
 float curl=surf(base*6.18+vec2(-t*.71,3.12*n+.092*t));
 float twist=h+.46*sin(u*9.77-t*.83+sky.z)+.64*(curl-.5)+.29*(n-.5);
 float filament=exp(-abs(twist)*4.53);
 float core=exp(-abs(twist)*23.);
 float haze=surf(base*14.76+vec2(-t*1.16,4.81*n));
 float ridge=exp(-abs(h+.024*sin(34.*u-1.18*t)-.944)*39.);
 float outline=exp(-abs(abs(h)-.979)*66.);
 float gas=filament*(.19+1.37*haze)+.18*core;
 float shift=.5+.5*sin(sky.z*.81+u*5.3+t*.43+h*1.88);
 vec3 violet=vec3(.41,.063,1.14);
 vec3 teal=vec3(.049,.719,1.99);
 vec3 mist=mix(vec3(.011,.013,.071),vec3(.143,.024,.372),n);
 mist+=mix(violet,teal,shift)*gas;
 mist+=vec3(.96,.369,.96)*(.18*core+pow(haze,3.)*.61);
 vec2 slide=vec2(t*.083+edge.y*4.3,.0);
 vec3 points=dust(base*28.+slide,t,sky.z)+dust(base*81.+slide*1.79,t,sky.z+4.34)*.69;
 vec3 light=vec3(.43,1.39,2.71)*ridge+vec3(.82,.37,1.77)*outline;
 vec3 ink=mist+2.6*points+light*(.69+.36*sin(9.8*u-t*2.87));
 float opacity=unit(.68+.37*gas+outline+.24*n);
 ALBEDO=dye*ink*(1.+.246*edge.y);
 ALPHA=opacity*edge.z*smoothstep(.01,.138,u);
}
