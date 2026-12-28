// The drill field: the same baked layers under its own painted weights.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/layers.gdshaderinc"
uniform sampler2D weights : filter_linear,repeat_disable;
varying vec2 p;
varying vec3 up;
void vertex(){p=VERTEX.xz;up=NORMAL;}
void fragment(){
 vec4 w=texture(weights,p/256.+.5);
 Soil s=layered(p,w,0.);
 float edge=max(abs(p.x),abs(p.y));
 ALBEDO=s.a.rgb*s.a.rgb*(w.a*.36+.82)*mix(1.,.3,smoothstep(100.,158.,edge));
 NORMAL=normalize((VIEW_MATRIX*vec4(laid(s.n,normalize(up)),0.)).xyz);
 ROUGHNESS=s.n.a*.45+.55;
 SPECULAR=.16;
}
