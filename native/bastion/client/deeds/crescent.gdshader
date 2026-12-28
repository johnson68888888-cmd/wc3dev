// A blade of night with a burning edge, its fire torn off backwards. Instance: how much is left 0..1, heat, seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
uniform float clock;
varying flat vec4 run;
void vertex(){run=INSTANCE_CUSTOM;}
void fragment(){
 // Across 0 at the back to 1 at the edge, along -1..1.
 float v=UV.y,u=UV.x*2.-1.;
 float torn=surge(vec3(u*5.,v*1.6+clock*3.2,run.z))*.5+.5;
 float body=smoothstep(torn*.75,torn*.75+.3,v)*ebb(1.,.72,abs(u))*smoothstep(0.,.35,run.x);
 float edge=smoothstep(.84,.96,v);
 float k=edge*.9+ebb(.35,0.,abs(v-.42))*torn*.75;
 ALBEDO=gold(k)*body*run.y*(k+.12);
 ALPHA=body*.9;
}
