// A blade of night with a burning edge, its fire torn off backwards. Instance: how much is left 0..1, heat, seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
uniform float clock;
varying flat vec4 run;
void vertex(){run=INSTANCE_CUSTOM;}
void fragment(){
 // Across 0 at the back to 1 at the edge, along -1..1.
 float v=UV.y,u=UV.x*2.-1.;
 float visibility=ebb(1.,.72,abs(u))*smoothstep(0.,.35,run.x);
 vec4 q=cut_air(u*.8+clock*.3,v,.55*(1.-run.x),run.z,gold(.62)*1.25,visibility,SCREEN_UV);
 ALBEDO=q.rgb*run.y;
 ALPHA=q.a*min(run.y,1.);
}
