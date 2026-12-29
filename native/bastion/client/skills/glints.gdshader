// Needle-like flakes rotate as they separate, decelerate and fall to the ground. Time can run either way.
shader_type spatial;
render_mode fog_disabled,unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 shade;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float i=VERTEX.z+f.z;
 float a=random2(vec2(i,3.62));
 float b=random2(vec2(i,4.17));
 float c=random2(vec2(i,1.63));
 float phi=TAU*c;
 float t=f.x;
 float r=length(MODEL_MATRIX[0].xyz);
 float h=terrain_at(MODEL_MATRIX[3].xz);
 float spin=t*(3.+a*13.)+c*29.;
 vec3 p=MODEL_MATRIX[3].xyz+vec3(cos(phi),0.,sin(phi))*r*(.19+.94*b)*(1.-exp(-3.5*t));
 float y=p.y+r*(.57+2.81*a)*t-9.67*t*t;
 p.y=max(h+.021,y);
 vec4 v=VIEW_MATRIX*vec4(p,1.);
 vec2 d=vec2(sin(spin),cos(spin));
 v.xy+=(d*VERTEX.x+vec2(-d.y,d.x)*sin(spin*2.)*VERTEX.y*.44)*(.018+.073*r*b*b);
 POSITION=PROJECTION_MATRIX*v;
 shade=vec4(COLOR.rgb*(.27+2.11*pow(abs(sin(spin)),8.)),(1.-smoothstep(.41,1.,f.y))*f.w);
}
void fragment(){
 ALBEDO=shade.rgb+vec3(.21,.27,.32);
 ALPHA=shade.a*(1.-step(.98,abs(UV.x-.5)*2.+abs(UV.y-.5)*1.9));
}
