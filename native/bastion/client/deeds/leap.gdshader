// An arc of fire that runs through its own length, pointed at its head and frayed at its tail. Instance: head and tail
// 0..1, heat, seed.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,fog_disabled;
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
 float flow=surge(vec3(u*13.-clock*5.,own.y*3.,own.z*9.+run.w))*.5+.5;
 float thin=max(ebb(.22,0.,left),ebb(.45,0.,past));
 if(left<0.||past<0.||face<thin*.75+flow*.42-.12)discard;
 ALBEDO=gold(face*.42+flow*1.05-.5)*run.z;
}
