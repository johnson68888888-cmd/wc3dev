// The court's floating gear in its own painted surface: its stones burn with the wearer's power. An image is
// half there.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/inlay.gdshaderinc"
#include "res://rim.gdshaderinc"
#include "res://relief.gdshaderinc"
global uniform float dusk;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map:filter_linear_mipmap_anisotropic;
uniform sampler2D bumps:filter_linear_mipmap_anisotropic;
varying flat vec2 fire;
void vertex(){fire=INSTANCE_CUSTOM.xy;}
void fragment(){
 float graze=grazing(normalize(NORMAL),VIEW);
 if(fire.y>.5&&fract(52.9829189*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))>graze*.5+.36)discard;
 vec3 ink=texture(paint,UV).rgb;
 vec3 orm=texture(surface_map,UV).rgb;
 ALBEDO=ink;
 ROUGHNESS=max(orm.g,.34);
 METALLIC=orm.b;
 vec2 relief_xy=texture(bumps,UV).xy*2.-1.;
 NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,normalize(NORMAL),relief_xy,0.);
 float stone=blue_stone(ink);
 EMISSION=ink*stone*fire.x*(dusk*.9+.6);
 if(fire.y>.5)EMISSION+=vec3(.42,.3,1.25)*(graze*graze*1.1+.1);
}
