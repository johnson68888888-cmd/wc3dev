// A place where time stands still: everything in it loses its colour but what is red. Resolved against
// depth, so it ends
// in the world and not on the screen. Raw row: middle and radius; colour: how much is felt 0..1, light on its edge.
shader_type spatial;
render_mode blend_mix,unshaded,
 cull_disabled,depth_draw_never,depth_test_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_nearest;
uniform sampler2D behind:hint_depth_texture,repeat_disable,filter_nearest;
varying flat vec3 ring;
varying flat vec2 felt;
void vertex(){
 ring=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 felt=INSTANCE_CUSTOM.xy;
 POSITION=vec4(VERTEX.xy*2.,1.,1.);
}
void fragment(){
 vec4 q=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(behind,SCREEN_UV).r);
 vec3 spot=(INV_VIEW_MATRIX*vec4(q.xyz/q.w,1.)).xyz;
 float off=length(spot.xz-ring.xy)-ring.z;
 float inside=ebb(.12,-.12,off)*felt.x;
 float lip=ebb(.16,0.,abs(off))*felt.y;
 if(inside+lip<.002)discard;
 vec3 c=textureLod(seen,SCREEN_UV,0.).rgb;
 float lum=dot(c,vec3(.24,.62,.14));
 vec3 cold=vec3(.86,.94,1.06)*(lum*1.12+lum*lum*.5);
 // Blood keeps its colour, earth does not.
 float red=ebb(.3,.14,max(c.g,c.b)/max(c.r,.0001))*smoothstep(.004,.02,c.r);
 ALBEDO=mix(c,mix(cold,c*1.25,red),inside)+vec3(.75,.012,.03)*lip;
 ALPHA=1.;
}
