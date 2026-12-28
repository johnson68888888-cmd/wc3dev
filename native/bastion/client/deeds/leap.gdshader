// An arc of fire that runs through its own length, pointed at its head and frayed at its tail. Instance: head and tail
// 0..1, heat, seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
uniform float clock;
varying vec3 own;
varying flat vec4 run;
void vertex(){
 own=VERTEX;
 run=INSTANCE_CUSTOM;
}
void fragment(){
 float u=UV.x,left=run.x-u,past=u-run.y;
 float face=min(abs(dot(normalize(NORMAL),VIEW)),1.);
 if(left<0.||past<0.)discard;
 float flow=surge(vec3(u*13.-clock*5.,own.y*3.,own.z*9.+run.w))*.5+.5;
 // Threads that run with it, so that it is torn along its length.
 float hair=swell(vec3(u*22.-clock*8.,own.z*34.+flow*3.,run.w))*.5+.5;
 float thin=max(ebb(.22,0.,left),ebb(.7,0.,past));
 float cover=smoothstep(0.,.42,face-thin*.8-flow*.4-hair*.42+.3);
 ALBEDO=gold(face*.3+flow*.7+hair*.6-.62)*run.z*cover;
 ALPHA=cover*.7;
}
