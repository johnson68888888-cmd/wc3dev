// The hooked meshes keep their author-painted bone tips. Sap beads on wood before a dry breakup.
shader_type spatial;
render_mode cull_disabled;
#include "res://hero/grain.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform int family;
varying vec4 fx;
varying vec3 local;
void vertex(){
 fx=INSTANCE_CUSTOM;
 local=VERTEX;
 VERTEX.x+=sin(VERTEX.y*5.7+fx.w)*fx.y*.021*VERTEX.y;
}
void fragment(){
 vec3 skin=texture(paint,UV).rgb;
 float n=turbulence(vec2(local.x+local.z,local.y*.31)*11.+fx.z);
 float drips=grain(vec2(local.x*44.+local.z*42.,local.y*4.+fx.w*.35));
 float wet=smoothstep(.19,.77,n*.66+drips*.46+.27*fx.x-.21*local.y);
 float dry=fx.y*1.53+local.y*.29-.33*n;
 if(dry>.9)discard;
 vec3 living=mix(skin*1.06,vec3(.126,.005,.011),wet*.89);
 ALBEDO=mix(living,vec3(.156,.114,.109)*(.7+.6*n),smoothstep(.14,.76,dry));
 float rim=pow(max(0.,1.-abs(dot(normalize(NORMAL),normalize(VIEW)))),3.);
 EMISSION=vec3( .38,.011,.013)*(rim*.59+wet*.21)*fx.x*(1.-fx.y);
 ROUGHNESS=mix(.78,.18,wet*(1.-fx.y));
}
