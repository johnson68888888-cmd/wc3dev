// Dusk that falls between a leader and his mark while he gathers a great move. Resolved against depth, so it lies in the
// world; what burns in it keeps its light. Raw row: from, to, reach, clock, how much, and which of the three.
shader_type spatial;
render_mode blend_mul,unshaded,cull_disabled,depth_draw_never,depth_test_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_nearest;
uniform sampler2D behind:hint_depth_texture,repeat_disable,filter_nearest;
varying flat vec4 axis;
varying flat vec4 own;
void vertex(){
 axis=vec4(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 own=vec4(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1],MODEL_MATRIX[3][1]);
 POSITION=vec4(VERTEX.xy*2.,1.,1.);
}
void fragment(){
 vec4 q=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,texture(behind,SCREEN_UV).r,1.);
 vec2 spot=(INV_VIEW_MATRIX*vec4(q.xyz/q.w,1.)).xz;
 vec2 ab=axis.zw-axis.xy,ap=spot-axis.xy;
 vec2 off=ap-ab*clamp(dot(ap,ab)/max(dot(ab,ab),.001),0.,1.);
 float cloud=sin(spot.x*.87+own.y)*cos(spot.y*.63-own.y);
 float curl=cos(spot.x*1.57-spot.y*1.29+cloud);
 float felt=ebb(1.,.43,length(off)/max(own.x,.001)+cloud*.044+curl*.017)*own.z;
 if(felt<.002)discard;
 vec3 c=textureLod(seen,SCREEN_UV,0.).rgb;
 float heat=smoothstep(.09,.63,c.r-c.b*.73);
 float ice=smoothstep(.07,.58,c.b-c.g*.48);
 vec3 dye=own.w<.5?vec3(.17,.109,.155):own.w<1.5?vec3(.26,.239,.44):vec3(.48,.071,.127);
 // Night has taken its share already.
 dye=mix(dye,vec3(1.),dusk*.45);
 ALBEDO=mix(vec3(1.),dye,felt*(1.-(own.w>.5&&own.w<1.5?ice:heat)));
}
