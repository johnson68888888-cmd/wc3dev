// The picture behind a cut in the air, slipped along it and drawn towards it. Instance: metres of either.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_linear;
varying flat vec2 slide;
varying flat vec2 pull;
void vertex(){
 vec3 mid=MODEL_MATRIX[3].xyz;
 mat4 look=PROJECTION_MATRIX*VIEW_MATRIX;
 vec4 a=look*vec4(mid,1.);
 vec4 b=look*vec4(mid+normalize(MODEL_MATRIX[0].xyz),1.);
 vec4 c=look*vec4(mid+normalize(MODEL_MATRIX[1].xyz),1.);
 vec2 flip=vec2(.5,-.5);
 slide=(b.xy/b.w-a.xy/a.w)*flip*INSTANCE_CUSTOM.x;
 pull=(c.xy/c.w-a.xy/a.w)*flip*INSTANCE_CUSTOM.y;
}
void fragment(){
 float u=UV.x*2.-1.,v=1.-UV.y*2.;
 float fades=ebb(1.,.55,abs(u))*ebb(1.,.1,abs(v));
 float swim=swell(vec3(u*9.,v*5.,clock*2.4))*.25+1.;
 vec2 by=(slide*fades+pull*fades*ebb(1.,.15,abs(v))*swim)*sign(v);
 // Nothing is known beyond the edge of the screen.
 vec2 rim=min(SCREEN_UV,1.-SCREEN_UV);
 ALBEDO=textureLod(seen,SCREEN_UV+by*smoothstep(0.,.16,min(rim.x,rim.y)),0.).rgb;
 ALPHA=smoothstep(0.,.02,fades);
}
