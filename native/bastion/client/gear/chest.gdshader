// Rotate and lift a painted loot chest.
shader_type spatial;
render_mode cull_back;
#include "res://relief.gdshaderinc"
#include "res://world/prop_surface.gdshaderinc"
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D relief : hint_normal, filter_linear_mipmap, repeat_disable;
uniform sampler2D orm : filter_linear_mipmap, repeat_disable;
uniform float seconds;
uniform float bob;
uniform float spin;
varying vec3 trim;
void vertex() {
 float a=seconds*spin+INSTANCE_CUSTOM.w;
 float s=sin(a),c=cos(a);
 VERTEX.xz=mat2(vec2(c,s),vec2(-s,c))*VERTEX.xz;
 NORMAL.xz=mat2(vec2(c,s),vec2(-s,c))*NORMAL.xz;
 VERTEX.y+=bob*sin(a*1.6);
 trim=INSTANCE_CUSTOM.rgb;
}
void fragment() {
 vec3 tex=texture(paint,UV).rgb;
 vec3 response=surface_response(texture(orm,UV).gb,UV2.x,0.);
 ALBEDO=tex*mix(.68,.94,UV2.x);
 ROUGHNESS=response.x;
 SPECULAR=response.y;
 METALLIC=response.z;
 AO=mix(.56,1.,UV2.x);
 vec2 slope=texture(relief,UV).xy*2.-1.;
 NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,NORMAL,slope*finish.w,0.);
 float rim=pow(clamp(1.-dot(NORMAL,VIEW),0.,1.),2.);
 EMISSION=trim*(.009+.089*rim)*(.21+.79*response.z)+tex*.025;
}
