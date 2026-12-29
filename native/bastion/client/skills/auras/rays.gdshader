// Thin pillars of scattered sunlight lift from the moving edges of the shields.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
varying vec3 colour;
varying vec2 light;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float a=random2(vec2(i+f.z,.37));
 float b=random2(vec2(i+f.z,4.71));
 float c=random2(vec2(i+f.z,3.14));
 float cycle=fract(a+f.y*(.34+.36*b));
 float t=UV.x;
 float theta=6.283*c+f.y*.73;
 vec3 dir=radius_at(theta);
 float h=(.174+.87*pow(b,2.7))*(.31+.71*sin(cycle*PI));
 vec3 xyz=dir*(.506+.293*a+.049*t);
 xyz.y=.015+t*h;
 vec4 view=MODELVIEW_MATRIX*vec4(xyz,1.);
 view.x+=(UV.y-.5)*(.027+.27*c*c)*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*view;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz);
 float fade=1.-.77*smoothstep(.58,.97,dot(dir,eye));
 light=vec2(fade*windowed(cycle,.29)*f.w,c);
 colour=COLOR.rgb*mix(vec3(2.1,.81,.12),vec3(1.24,.81,.34),b);
}
void fragment(){
 float d=abs(UV.y*2.-1.);
 float s=pow(unit(1.-UV.x),1.66);
 float dust=cloud(vec2(UV.x,UV.y*3.4)+light.y*57.);
 ALBEDO=colour*(.61*exp(-d*72.)+.201*exp(-d*3.67)+.044*dust);
 ALPHA=light.x*s*windowed(UV.y,.34)*smoothstep(.0,.066,UV.x);
}
