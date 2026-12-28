// A soul torn out of its body, in the shape of the wraith that cries. Instance: its place and size, and its pose.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_back,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/poses.gdshaderinc"
uniform float clock;
varying vec3 own;
void vertex(){
 vec3 n;
 own=posed(VERTEX_ID,INSTANCE_CUSTOM.x,n);
 VERTEX=own;
 NORMAL=n;
}
void fragment(){
 float rim=pow(1.-abs(dot(normalize(NORMAL),VIEW)),1.47);
 float fleck=surge(vec3(own.xy*20.,own.z*18.-clock*1.9));
 ALBEDO=vec3(.13,.61,1.04)*(rim*.84+smoothstep(-.22,.3,fleck)*.45)+vec3(.031,.119,.313);
 ALPHA=.59;
}
