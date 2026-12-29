// Short gold strokes surge up from each ribcage, fan out over the shoulders and fade into the wind.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_add,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 glow;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float u=UV.x;
 float a=random2(vec2(j,f.w));
 float h=unit(f.x*2.76-.29*a);
 float angle=TAU*a+u*1.317+3.18*f.x;
 vec2 dir=vec2(sin(angle),cos(angle));
 float r=.16+.26*u*u+.56*u*u*a;
 float w=(UV.y-.5)*(.031+.104*a)*(1.-.73*u);
 vec2 pos=(dir*r+vec2(dir.y,-dir.x)*w)*h;
 VERTEX=vec3(pos.x,-.81+u*(1.43+.64*a)*h+.16*f.x,pos.y);
 glow=vec4(COLOR.rgb*(.776+.72*a),f.z);
}
void fragment(){
 ALBEDO=glow.rgb;
 ALPHA=glow.a*windowed(UV.x,.34)*windowed(UV.y,.472)*.681;
}
