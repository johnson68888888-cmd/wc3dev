// The iris drinks the captive's pulse along fine branching strands extending from its corners.
shader_type spatial;
render_mode fog_disabled,cull_disabled,blend_add,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying vec4 dye;
varying vec2 noise_key;
void vertex(){
 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j,.777));
 float b=random2(vec2(j,31.71));
 float u=UV.x;
 float side=mod(j,2.)<1.?1.:-1.;
 float sway=sin(u*5.42+7.67*a+f.x*3.17);
 float radius=sin(PI*u);
 float start=side*(.193+.48*b);
 float angle=3.14*a+f.x*2.1+u*3.13;
 vec3 from=MODEL_MATRIX[3].xyz;
 vec3 v=MODEL_MATRIX[2].xyz;
 vec3 right=MODEL_MATRIX[0].xyz;
 vec3 deep=MODEL_MATRIX[1].xyz;
 float branch=.064*sin(u*36.1+j+f.x*5.1)+.17*sway;
 float curl=.061+.47*a;
 float w=(.006+.039*pow(b,8.))*(UV.y-.5);
 float x=start*(1.-smoothstep(.0,.97,u))+radius*(branch+curl*cos(angle)*.51)+w;
 float y=radius*(.53*curl*sin(angle)+.073*sway);
 vec3 pos=from+v*(u*(.94+.06*u))+right*x+deep*y;
 pos.y-=length(right)*(.036+.172*sin(abs(start)*PI))*(1.-u);
 POSITION=PROJECTION_MATRIX*(VIEW_MATRIX*vec4(pos,1.));
 dye=vec4(mix(vec3(.81,.026,1.57),vec3(2.91,.018,.114),b)*COLOR.rgb,.071+.41*b);
 noise_key=vec2(a,b);
}
void fragment(){
 float x=UV.x;
 float wave=fract(1.67*f.x+noise_key.x+.92*x);
 float thrust=exp(-abs(wave-.41)*23.);
 float n=surf(vec2(6.1*x-1.37*f.x,noise_key.y*13.+UV.y*.43));
 ALBEDO=(dye.rgb+vec3(1.13,.436,.624)*thrust)*(.516+.731*n+1.36*thrust);
 ALPHA=dye.a*f.w*windowed(x,.168)*windowed(UV.y,.457)*smoothstep(.28,.81,n+.21*f.y);
}
