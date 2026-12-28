// The ground round the crowned stag, in one piece, read from the wild lords' map of the soil. fx: strength, clock, beat.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/gorse.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
void fragment(){
 vec4 mark=soil_mark(at);
 if(mark.a<.02)discard;
 Loam o=bloody(at,mid,mark.b,mark.a,fx.z,fx.y);
 if(o.cover<.01)discard;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(o.slope.x,1.,o.slope.y)),0.)).xyz);
 ALBEDO=o.skin;
 ROUGHNESS=o.rough;
 SPECULAR=.5;
 EMISSION=o.glow;
 ALPHA=o.cover;
}
