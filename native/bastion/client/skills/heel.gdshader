// Momentum throws droplets back from the foot. The largest ones fall and rebound once.
shader_type spatial;
render_mode blend_add,depth_draw_never,cull_disabled,unshaded,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying float intensity;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*17.4;
 float a=random2(vec2(id,.17));
 float b=random2(vec2(id,1.62));
 float c=random2(vec2(id,9.77));
 float d=random2(vec2(id,6.12));
 float t=fx.y-.071*c;
 float age=unit(t/(.33+.43*d));
 float phi=a*TAU;
 float kick=.057+sin(age*1.54)*(.11+.52*b);
 vec3 p=vec3(sin(phi)*kick-.47*age,0.,cos(phi)*kick);
 p.y=.017+.33*square(c)*abs(sin(PI*age*1.74-.063))*(1.-age);
 p*=fx.w;
 vec4 pos=MODELVIEW_MATRIX*vec4(p,1.);
 float q=length(MODEL_MATRIX[0].xyz);
 float w=(.0067+.027*b*b*b)*q;
 pos.xy+=w*VERTEX.xy*vec2(1.7,1.);
 POSITION=PROJECTION_MATRIX*pos;
 float k=windowed(age,.14)*square(1.-age);
 vec3 blue=mix(vec3(.011,.26,.95),vec3(.04,1.36,2.4),d);
 vec3 colour=fx.x>.5?mix(vec3(2.07,.009,.007),vec3(1.98,.116,.041),smoothstep(.31,.64,d)):blue;
 intensity=k*(.46+.74*d);
 dye=COLOR.rgb*colour;
}
void fragment(){
 ALBEDO=dye*intensity;
 ALPHA=1.-smoothstep(.0,1.,length(UV*2.-1.));
}
