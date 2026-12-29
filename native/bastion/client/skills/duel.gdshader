// The weapon striking the guard collects a line of heat along its edge.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 world;
varying vec4 arc;
void vertex(){
 arc=INSTANCE_CUSTOM;
 world=VERTEX;
}
void fragment(){
 vec3 metal=texture(paint,UV).rgb;
 float rim=pow(unit(1.-abs(dot(NORMAL,VIEW))),3.);
 float hot=smoothstep(.41,.58,length(metal));
 float n=field(world*vec3(34.,8.,21.)+arc.x);
 ALBEDO=vec3(.149,.109,.071)+metal*.89;
 EMISSION=vec3(1.96,.29,.046)*(.07+.71*arc.w)*(.217+.83*n)*(hot+.72*rim);
 ROUGHNESS=.254;
 METALLIC=.813;
}
