// Curling convection jets, shorter near the equator. Each shell tears into wisps at the tip.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 flow;
varying vec3 tint;
varying vec3 hot;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.19*fx.z;
 float a=random2(vec2(id,3.71));
 float b=random2(vec2(id,1.51));
 float c=random2(vec2(id,.43));
 float d=random2(vec2(id,4.74));
 float t=fx.y;
 float s=UV.x;
 float w=UV.y*2.-1.;
 float angle=TAU*a+.26*t;
 float z=(d-.5)*(VERTEX.z<57.?1.27:1.97);
 vec3 up=vec3(cos(angle)*sqrt(1.-z*z),sin(angle)*sqrt(1.-z*z),z);
 vec3 side=vec3(-sin(angle),cos(angle),0.);
 vec3 axis=cross(up,side);
 float u=fract(b+t*(.69+.57*d));
 float reach=.131+.296*c+.136*sin(PI*u);
 float flame=sin(6.75*s+TAU*b-t*7.43);
 float spin=TAU*d+1.71*s;
 float curl=vl(vec2(3.41*s-1.49*t+11.3*b,1.21*w+17.*d))-.5;
 float lift=.878+reach*s+.13*sin(PI*s)+.13*curl;
 float width=(.115+.187*d)*(1.-s*.61);
 vec3 p=up*lift+side*((.13*flame+.46*(c-.5))*s+curl*.151);
 p+=axis*.32*(d-.5)*s;
 p+=width*w*(side*cos(spin)+axis*sin(spin));
 p.y+=.169*s*s;
 VERTEX=p;
 flow=vec3(2.56*s-1.7*t+17.*b,w*1.71+.89*c,curl);
 float rim=1.-abs(normalize(mat3(MODELVIEW_MATRIX)*up).z);
 hot=vec3(fx.w*windowed(u,.2)*(.084+1.754*rim*rim),b,t);
 tint=COLOR.rgb;
}
void fragment(){
 float v=abs(UV.y*2.-1.);
 float n=surf(flow.xy+flow.z*1.27);
 float o=surf(flow.xy*2.89+1.49*n+vec2(-hot.z,.0));
 float h=surf(flow.xy*6.13+2.31*o+hot.z);
 float value=.52*n+.28*o+.2*h;
 float cut=.347+.241*v+.173*UV.x+.12*flow.z;
 float jet=smoothstep(.0,.14,value-cut);
 float edge=pow(unit(1.-abs(value-cut-.011)*15.),4.);
 vec3 fire=mix(vec3(.51,.013,.001),vec3(2.46,.53,.041),smoothstep(.34,.73,value));
 ALBEDO=fire*tint*(.61*jet+.47*edge)*hot.x*(.59+hot.y);
 ALPHA=windowed(UV.y,.17)*windowed(UV.x,.24);
}
