// Hot air over a body. It only bends what stands behind it. fx: strength, clock, seed.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled,skip_vertex_transform;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D behind:hint_screen_texture,filter_linear,repeat_disable;
varying flat vec4 fx;
varying flat vec2 size;
void vertex(){
 fx=INSTANCE_CUSTOM;
 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz));
 vec4 at=VIEW_MATRIX*vec4(MODEL_MATRIX[3].xyz,1.);
 at.xy+=VERTEX.xy*2.*size;
 VERTEX=at.xyz;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float mask=smoothstep(1.,.35,length(p*vec2(1.,.92)))*fx.x;
 if(mask<.01)discard;
 vec2 q=p*size*vec2(1.5,.8)+vec2(fx.z,fx.y*1.9);
 vec2 push=vec2(surf(q)-.5,surf(q*1.3+17.)-.5);
 vec2 way=push*mask*size.y/max(-VERTEX.z,1.)*vec2(.055,.075);
 ALBEDO=textureLod(behind,SCREEN_UV+way,0.).rgb;
 ALPHA=smoothstep(0.,.3,mask);
}
