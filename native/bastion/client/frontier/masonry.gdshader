// The landmark stream has no tangent channel. Derive the frame in the same space as animated bodies.
shader_type spatial;
#include "res://relief.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bumps:filter_linear_mipmap_anisotropic;
uniform sampler2D finish:filter_linear_mipmap_anisotropic;
void fragment(){
 vec3 orm=texture(finish,UV).rgb;
 ALBEDO=texture(paint,UV).rgb;
 METALLIC=orm.b*.8;
 ROUGHNESS=max(orm.g,mix(.58,.34,orm.b));
 vec2 tilt=texture(bumps,UV).xy*2.-1.;
 NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,normalize(NORMAL),tilt,.01);
}
