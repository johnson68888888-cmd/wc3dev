// A boot or shoulder throws a wedge of grit that rolls along the ground, distinct from the luminous edge.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 shade;
varying vec4 seed;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.z*231.;
 float a=random2(vec2(j,2.88));
 float b=random2(vec2(j,.83));
 float c=random2(vec2(j,7.49));
 float r=length(MODEL_MATRIX[0].xyz);
 float t=max(.0,f.y-.17*b);
 float angle=(c-.5)*(1.03+1.73*b);
 float d=(.16+1.21*a)*(1.-exp(-t*4.2));
 vec3 p=MODEL_MATRIX[3].xyz+mat3(MODEL_MATRIX)*vec3(cos(angle),.0,sin(angle))*d;
 float w=r*(.11+b*b*.37)*(.42+1.76*t);
 p.y=terrain_at(p.xz)+r*(.036+.22*b*t+.227*a*sin(t*PI));
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 eye.xy+=VERTEX.xy*vec2(w*1.56,w);
 POSITION=PROJECTION_MATRIX*eye;
 seed=vec4(a,b,c,t);
 vec3 dark=vec3(.063,.058,.054);
 vec3 lit=COLOR.rgb*(.26+.57*a)*exp(-t*3.1);
 float life=smoothstep(.0,.061,t)*(1.-smoothstep(.169,.812+.186*a,f.y));
 shade=vec4(dark+lit,life);
}
void fragment(){
 vec2 p=UV-.5;
 float n=surf(p*1.93+vec2(13.7*seed.y,seed.z*3.43+seed.w*.87));
 float mask=1.-smoothstep(.033,.472,length(p)+.67*(.49-n));
 ALBEDO=shade.rgb*(.37+.92*n+UV.y*.45);
 ALPHA=.49*shade.a*mask;
}
