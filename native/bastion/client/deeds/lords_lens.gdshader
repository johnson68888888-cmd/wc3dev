// Light bends round the heart of the vortex, and a ring of it runs out when the heart bursts. Raw row: middle and
// reach, how much it bends, how strong the ring is and how far it has run.
shader_type spatial;
render_mode blend_mix,unshaded,
 cull_disabled,depth_draw_never,depth_test_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_linear;
varying flat vec4 lens;
varying flat vec3 own;
varying flat float shown;
void vertex(){
 vec4 eye=VIEW_MATRIX*vec4(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0],1.);
 vec4 q=PROJECTION_MATRIX*eye;
 float r=MODEL_MATRIX[3][0]*abs(PROJECTION_MATRIX[1][1])/max(1.,-eye.z);
 float aspect=abs(PROJECTION_MATRIX[1][1]/PROJECTION_MATRIX[0][0]);
 vec2 at=q.xy/q.w*.5;
 lens=vec4(.5+at.x,.5-at.y,r/aspect*.5,r*.5);
 lens.y=PROJECTION_MATRIX[1][1]<0.?.5+at.y:lens.y;
 own=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 shown=eye.z<-1.?1.:0.;
 POSITION=vec4(VERTEX.xy*2.,1.,1.);
}
void fragment(){
 vec2 delta=SCREEN_UV-lens.xy;
 float d=length(delta/max(lens.zw,vec2(.0001)));
 float ring=exp(-7.*abs(d-own.z))*own.y;
 float bend=exp(-1.45*d*d)*own.x;
 float felt=smoothstep(.006,.54,bend+ring)*shown;
 if(felt<.004)discard;
 vec2 by=delta*(bend*.32-ring*.136)+vec2(-delta.y,delta.x)*bend*.135;
 vec2 rim=min(SCREEN_UV,1.-SCREEN_UV);
 by*=smoothstep(0.,.1,min(rim.x,rim.y));
 vec3 c=textureLod(seen,SCREEN_UV+by,0.).rgb;
 c.b=textureLod(seen,SCREEN_UV+by*1.16,0.).b;
 ALBEDO=c+vec3(.12,.059,.34)*ring;
 ALPHA=felt;
}
