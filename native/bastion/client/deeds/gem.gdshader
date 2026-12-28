// Her lance and her spires, as painted, their red made blood: deep, wet and lit from inside. Instance: how hot.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/garnet.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform float clear=.7;
varying vec3 own;
varying flat float heat;
void vertex(){
 own=VERTEX;
 heat=INSTANCE_CUSTOM.x;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 float red=smoothstep(.06,.28,ink.r-ink.g);
 float lum=dot(ink,vec3(.3,.5,.2));
 vec3 face=normalize((INV_VIEW_MATRIX*vec4(NORMAL,0.)).xyz);
 ALBEDO=mix(ink*.5,vec3(.36,.006,.013)*(lum*1.7+.12),red);
 ROUGHNESS=.42;
 METALLIC=.05;
 EMISSION=garnet(face,-(INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz,own*4.,heat)*(red*clear+.06)*(lum*1.3+.35);
}
