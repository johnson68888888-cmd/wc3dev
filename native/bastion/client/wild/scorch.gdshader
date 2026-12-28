// The ground round the mountain lord, in one piece: what he has burnt is read from the wild lords' map of the soil.
// fx: how strongly he burns, clock.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/basalt.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
void fragment(){
 vec4 mark=soil_mark(at);
 if(mark.g<.02)discard;
 Rock o=basalt(at,mark.r*1.3,mark.g,smoothstep(.86,1.,mark.r)*.62,fx.y);
 if(o.cover<.01)discard;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(o.slope.x,1.,o.slope.y)),0.)).xyz);
 ALBEDO=o.skin;
 ROUGHNESS=o.shine;
 SPECULAR=.4;
 EMISSION=o.glow/max(o.cover,.3);
 ALPHA=o.cover*.96;
}
