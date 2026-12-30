// Real poses, front faces only. Opaque troops keep their colour even where a nearer imprint overlaps them.
shader_type spatial;
render_mode cull_back,unshaded,blend_mix,depth_draw_always,shadows_disabled,fog_disabled;
#include "res://deeds/frames.gdshaderinc"
#include "res://deeds/father/ink.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
#include "res://depth.gdshaderinc"
uniform sampler2D scene_depth:hint_depth_texture,repeat_disable,filter_nearest;
uniform int last;
uniform bool depth_only=false;
uniform float lifetime;
instance uniform vec3 progress=vec3(-1.);
varying vec3 local;
varying flat vec4 phase;

void vertex(){
 float pose=INSTANCE_CUSTOM.x;
 int a=int(pose);
 vec4 start=frame(VERTEX_ID,a);
 vec4 end=frame(VERTEX_ID,min(a+1,last));
 local=mix(start.xyz,end.xyz,fract(pose));
 float t=progress[clamp(int(INSTANCE_CUSTOM.z)-1,0,2)];
 float left=INSTANCE_CUSTOM.y-t;
 float ash=clamp(-left/lifetime,0.,1.);
 float seed=random2(MODEL_MATRIX[3].xz);
 float flash=sin(PI*clamp(left/INSTANCE_CUSTOM.w,0.,1.));
 phase=vec4(step(0.,t),flash,ash,seed);
 VERTEX=local;
 if(ash>0.){
  float curl=local.y*8.+seed*TAU+ash*3.;
  VERTEX.xz+=ash*(local.xz*1.42+vec2(sin(curl),cos(curl))*.27);
  VERTEX.y+=ash*.62;
  if(ash>=1.)VERTEX=vec3(0.);
 }
}
void fragment(){
 float depth=textureLod(scene_depth,SCREEN_UV,0.).r;
 if(depth>=FRAGCOORD.z)discard;
 vec4 hit=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,depth);
 vec3 spot=(INV_VIEW_MATRIX*vec4(hit.xyz/hit.w,1.)).xyz;
 if(spot.y-terrain_at(spot.xz)>.14)discard;
 vec4 mark=imprint(local,phase);
 if(mark.a<.01)discard;
 ALBEDO=mark.rgb;
 ALPHA=depth_only?.0:mark.a;
}
