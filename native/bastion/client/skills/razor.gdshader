// The cuts end at the terrain. A short-lived displaced seam stays behind after the glass falls.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying flat vec4 age;
varying vec3 tint;
varying vec2 at;
void vertex(){
 age=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 vec2 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(p)+.029-MODEL_MATRIX[3].y;
 at=VERTEX.xz;
}
void fragment(){
 float n=surf(at*11.49);
 vec3 axis=at.y*vec3(.61,1.,.7)+at.x*vec3(.303,-.064,-.68);
 vec3 width=abs(axis+.032*(n-.52));
 vec3 seen=smoothstep(vec3(.0),vec3(.077),age.xyz);
 vec3 mask=exp(-width*127.)+.347*exp(-width*19.);
 float open=smoothstep(-.179,.0,age.w);
 float fade=(1.-smoothstep(.143,1.817,age.w))*(1.-smoothstep(.43,1.,length(at)));
 float power=exp(-abs(age.w)*8.);
 vec3 lit=mask*seen;
 vec3 base=vec3(.011,.003,.041);
 vec3 glow=vec3(.16,1.28,2.57)*lit.x+vec3(1.67,.079,.39)*lit.y+vec3(.67,.32,2.1)*lit.z;
 ALBEDO=tint*(base+glow*(.28+.24*open+power));
 ALPHA=fade*unit(.44*dot(seen,vec3(.57))+dot(lit,vec3(1.21)));
}
