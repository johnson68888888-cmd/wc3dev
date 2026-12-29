// Crystalline dust carried out by the frost front, then thrown up when the frozen shells split.
shader_type spatial;
render_mode blend_add,unshaded,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 light_ice;
varying float glint;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,127.1));
 float e=random2(vec2(id,17.98));
 float t=f.y;
 float u=fract(t*(.33+.46*a)+e);
 float r=sqrt(b);
 float angle=id*2.4+.21*t+.177*sin(t*3.64+b*71.);
 float shock=smoothstep(.0,.57,f.x)*(1.-smoothstep(.17,1.537,f.x));
 float y=.76*u*(1.18-r*.37)+shock*e*.41;
 r*=.52+smoothstep(-.26,.72,t)*.53+.34*shock;
 vec3 p=vec3(cos(angle)*r,y,sin(angle)*r);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float bright=pow(unit(sin(t*9.15+id*74.6)),7.);
 float scale=length(MODEL_MATRIX[0].xyz);
 float w=(.0019+.012*pow(a,4.))*(1.+bright*2.36);
 at.xy+=VERTEX.xy*scale*w;
 POSITION=PROJECTION_MATRIX*at;
 light_ice=COLOR.rgb*vec3(.44,1.089,1.63);
 glint=f.w*windowed(u,.23)*(.37+1.68*bright)*(.48+.61*e);
}
void fragment(){
 vec2 p=abs(UV*2.-1.);
 float d=length(p);
 float k=exp(-6.*d*d)+exp(-min(p.x,p.y)*28.)*(1.-smoothstep(.18,1.,d));
 ALBEDO=light_ice;
 ALPHA=k*glint;
}
