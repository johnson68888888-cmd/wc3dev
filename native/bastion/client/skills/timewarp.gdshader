// Light filaments unthread in reverse order behind the returning figure.
shader_type spatial;
render_mode cull_disabled,blend_add,depth_draw_never,shadows_disabled,unshaded;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying float speed;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.z;
 float a=random2(vec2(j,1.38));
 float b=random2(vec2(6.71,j));
 float u=UV.x;
 float fwd=f.x*5.4+TAU*a;
 float angle=u*(5.46+b*3.)+fwd;
 float h=sin(PI*u);
 float r=sin(PI*u)*(.14+.647*a)+.07;
 VERTEX=vec3(cos(angle)*r+.014*u,sin(angle)*r+(UV.y-.5)*(.007+.048*b*b)+.28*h,u);
 dye=COLOR.rgb*(.437+.861*b)*f.y;
 speed=f.x+3.21*a;
}
void fragment(){
 float n=surf(vec2(UV.x*5.4+speed*5.,UV.y*1.354+speed));
 ALBEDO=dye*(.44+.73*n);
 ALPHA=windowed(UV.x,.17)*windowed(UV.y,.47)*n;
}
