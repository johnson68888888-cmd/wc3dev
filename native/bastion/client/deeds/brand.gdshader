// A sword drunk with fire that hangs in nobody's hand. Instance: how hot it is.
shader_type spatial;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
#include "res://deeds/steel.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D orm:filter_linear_mipmap_anisotropic;
uniform float clock;
varying vec3 own;
varying flat float hot;
void vertex(){
 own=VERTEX;
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){
 float graze=grazing(normalize(NORMAL),VIEW);
 vec3 plain;
 EMISSION=steel_light(texture(paint,UV).rgb,own,graze,clock,plain)*hot;
 ALBEDO=plain;
 ROUGHNESS=texture(orm,UV).g;
 METALLIC=texture(orm,UV).b*.4;
}
