// Four measured endpoints form a tapered blade fan. Threads share the leading edge with the steel.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 tones;
varying vec4 line;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float u=mix(f.x,f.y,UV.x);
 float j=VERTEX.z;
 float main=1.-step(.5,j);
 float a=random2(vec2(3.17,j));
 float b=random2(vec2(j,5.91));
 float y=UV.y;
 float q=mix(.694+.306*a+.028*(y-.5)+.053*u*(b-.21),.136+.879*y,main);
 vec3 start=MODEL_MATRIX[3].xyz+MODEL_MATRIX[1].xyz*UV.x;
 vec3 edge=mix(MODEL_MATRIX[0].xyz,MODEL_MATRIX[2].xyz,UV.x);
 vec3 p=start+edge*q;
 p.y+=u*(1.-main)*(.109*sin(3.*u+b*TAU)+.073*a);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
 line=vec4(u,q,main,f.z);
 tones=vec4(COLOR.rgb,f.w);
}
void fragment(){
 float u=line.x;
 float q=line.y;
 float n=surf(vec2(3.1*u+line.w*3.12,q*6.4+1.77));
 float v=surf(vec2(1.13*u+line.w*2.71,q*27.91));
 float flame=smoothstep(.066,.74,n+.43*v-.51*u-.29*(1.-q));
 float core=exp(-abs(q-.989)*58.);
 float rim=exp(-abs(q-.927)*31.);
 float trail=mix(.38*windowed(UV.y,.47),.46*pow(unit(q),2.)*flame+1.29*core+.28*rim,line.z);
 float fade=(1.-smoothstep(.028,.98,u))*(.52+.53*n);
 ALBEDO=mix(tones.rgb*.61,tones.rgb*1.97+vec3(1.44,1.25,1.16)*core,flame+.15);
 ALPHA=trail*fade*tones.a;
}
