// Lays the depth of a ghost before its light is drawn.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_back,depth_draw_always,shadows_disabled,fog_disabled;
#include "res://hero/form/ghost.gdshaderinc"
void fragment(){
 float n;
 if(worn(n)||fx.y<.02)discard;
 ALBEDO=vec3(0.);
 ALPHA=0.;
}
