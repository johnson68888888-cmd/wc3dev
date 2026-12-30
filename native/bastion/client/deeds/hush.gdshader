// Only the scarlet of the dance survives inside the stopped volume. The floor and the risen dust share a boundary.
shader_type spatial;
render_mode blend_mix,unshaded,
 cull_disabled,depth_draw_never,depth_test_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://deeds/scarlet.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_nearest;
uniform sampler2D behind:hint_depth_texture,repeat_disable,filter_nearest;
varying flat vec3 ring;
varying flat vec2 felt;
void vertex(){
 ring=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 felt=INSTANCE_CUSTOM.xy;
 // Clip the existing depth resolve to the projected bounds, including raised tiles and the tops of wings.
 vec2 side=sign(VERTEX.xy);
 vec2 extent=vec2(-1.);
 for(int i=0;i<8;i++){
  vec3 corner=vec3(float(i&1),float((i>>1)&1),float(i>>2))*2.-1.;
  vec3 p=vec3(ring.x,4.,ring.y)+corner*vec3(ring.z,12.,ring.z);
  vec4 clip=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
  extent=max(extent,side*clip.xy/max(.0001,clip.w));
 }
 POSITION=vec4(side*min(extent,vec2(1.)),1.,1.);
}
void fragment(){
 vec4 q=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(behind,SCREEN_UV).r);
 vec3 spot=(INV_VIEW_MATRIX*vec4(q.xyz/q.w,1.)).xyz;
 float depth=ring.z-length(spot.xz-ring.xy);
 float feather=clamp(fwidth(depth),.025,.095);
 if(depth<=0.)discard;
 vec3 c=textureLod(seen,SCREEN_UV,0.).rgb;
 float grey=dot(c,vec3(.27,.6,.13));
 float rim=1.-smoothstep(feather,feather*2.+.045,depth);
 vec3 edge=vec3(.48,.34,.32)*rim*(.46+felt.y)*min(.38,grey+.046);
 ALBEDO=mix(c,drained(c)+edge,smoothstep(0.,feather,depth)*felt.x);
 ALPHA=1.;
}
