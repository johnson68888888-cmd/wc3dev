// Sparks streaming through the blade and rolling off both ends of the guard.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 glow;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.64;
 float a=random2(vec2(id,2.77));
 float b=random2(vec2(id,.83));
 float c=random2(vec2(id,3.41));
 float d=random2(vec2(id,2.94));
 float e=random2(vec2(id,1.15));
 float age=fract(a+fx.y*(.7+.31*d));
 float h=b;
 float radius=.272*age+.084*c+.39*pow(c,3.)*age;
 vec3 p=vec3(cos(TAU*e)*radius,h+age*(d-.49)*.37,sin(TAU*e)*radius);
 if(c>.823){
  p.x+=.41*(b-.5);
  p.y=.81+.27*(d-.5)*age-.74*age*age*e;
 }
 if(e>.91){
  float spin=TAU*d+5.76*age;
  p.xz=vec2(cos(spin),sin(spin))*radius*1.58;
  p.y=.54+.41*c-1.063*age*age;
 }
 p.xz*=.513+.487*smoothstep(.0,.33,h);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float size=length(MODEL_MATRIX[0].xyz)*(.0034+.0128*d*d*d);
 at.xy+=VERTEX.xy*vec2(size,size*(1.+4.*pow(e,4.)));
 POSITION=PROJECTION_MATRIX*at;
 glow=COLOR.rgb*vec3(4.37,1.39,.161)*windowed(age,.21)*fx.w;
}
void fragment(){
 ALBEDO=glow;
 ALPHA=pow(unit(1.-length(UV*2.-1.)),1.47);
}
