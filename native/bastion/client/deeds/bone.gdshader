// A joint of the bone emperor's finger. His fire creeps along the cracks of old bone.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D orm:filter_linear_mipmap_anisotropic;
uniform float clock;
varying vec3 own;
void vertex(){own=VERTEX;}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 vec3 skin=texture(orm,UV).rgb;
 // Told apart on a blurred picture: grain of the paint would glitter.
 vec3 c=texture(paint,UV,3.5).rgb;
 float old=smoothstep(.05,.22,c.g)*smoothstep(.62,.78,c.g/max(c.r,.01));
 float crack=ebb(.2,0.,abs(swell(own*5.5-vec3(0.,clock*.05,0.))));
 float lick=swell(own*4.-vec3(0.,clock*.4,0.))*.25+.6;
 ALBEDO=ink;
 ROUGHNESS=max(.3,skin.g);
 METALLIC=skin.b*.45;
 EMISSION=mix(vec3(.05,.9,.42),vec3(.8,2.,1.3),.4)*crack*old*lick*.9;
}
