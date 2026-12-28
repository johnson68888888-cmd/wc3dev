// Counter-rotating tongues of hot vapour stretch, lift and break away from the impact column.
shader_type spatial;
render_mode blend_premul_alpha,cull_disabled,depth_draw_never,unshaded,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec3 flow;
varying vec4 data;
varying float turn;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.19*fx.z;
 float a=random2(vec2(id,1.91));
 float b=random2(vec2(id,.314));
 float c=random2(vec2(id,4.13));
 float d=random2(vec2(id,.81));
 bool fire=VERTEX.z<7.;
 float t=fx.y;
 float v=UV.x;
 float w=UV.y*2.-1.;
 float u=fract(c+t*(.31+.14*b));
 float wave=sin(7.13*v+TAU*c+t*4.6);
 float up=smoothstep(-.068,.193,t);
 float h=(.021+.71*v)*(.44+.56*up)*(.56+.74*d);
 float angle=TAU*a-t*(2.53+1.36*b)+v*(2.54+5.21*c)+.133*wave;
 if(fire)angle=-angle;
 float spread=.09+.096*c;
 angle+=w*(.52+.73*d);
 float fog=broad(vec2(v*6.41-t*2.44,w*1.91+11.32*a));
 float curls=vl(vec2(v*3.17-t*3.72,6.51*b+w*2.11));
 float roll=vl(vec2(v*9.1-t*3.27,5.94*b+w*.82)+2.4*fog)-.5;
 float bend=wave*(.093+.057*w)+.34*(fog-.5)+.157*(curls-.5)+.183*roll;
 float r=(.247+.41*smoothstep(.0,.241,v)+.32*v)*(.64+.46*a);
 r=(r+.112*w+bend+.117*sin(v*13.+id+t*6.))*up;
 if(!fire)r*=.92;
 r*=.828+.162*smoothstep(.39,1.08,t)-.174*smoothstep(1.39,1.69,t);
 float z=h+w*spread*.69+.076*(curls-.5)+.041*wave+.049*roll;
 vec2 axis=vec2(cos(angle),sin(angle));
 VERTEX=vec3(axis.x*r,z,axis.y*r);
 dye=COLOR.rgb;
 flow=vec3(3.71*v-1.99*t+a*11.1,2.11*w+.91*b,c);
 float power=.452+.211*sin(TAU*3.*u+v*6.91);
 data=vec4(fx.w*power*(.56+.58*b),float(fire),fog,curls);
 turn=t;
}
void fragment(){
 float x=UV.x;
 float w=2.*UV.y-1.;
 vec2 uv=flow.xy+flow.z*3.7;
 float a=surf(uv*.71+data.z);
 float n=surf(uv*1.73+vec2(-turn*.87,a*1.92));
 float m=surf(uv*3.41+vec2(-turn,turn*.52)+1.31*n);
 float f=cloud(uv*9.38+1.69*m);
 float tongue=.24*a+n*.34+m*.26+f*.16+data.z*.07;
 float boundary=.411+.258*abs(w)+.146*x+.059*(data.w-.5);
 float shape=smoothstep(-.06,.133,tongue-boundary);
 float filaments=pow(unit(1.-abs(tongue-boundary-.019)*15.),3.);
 float fade=windowed(UV.y,.29)*windowed(x,.21);
 float glow=smoothstep(.41,.73,tongue+.12*(m-.45));
 vec3 amber=mix(vec3(.254,.017,.004),vec3(3.48,.71,.056),glow);
 vec3 purple=mix(vec3(.242,.009,.531),vec3(1.06,.127,2.28),glow);
 vec3 colour=mix(purple,amber,data.y);
 float power=(shape+filaments*.54)*data.x*fade;
 ALBEDO=dye*colour*power;
 ALPHA=power*.71;
}
