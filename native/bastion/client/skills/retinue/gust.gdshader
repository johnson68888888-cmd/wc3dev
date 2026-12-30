// The shock front entrains several chipped filaments. Every splinter stays tied to the instant of contact.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 tint;
void vertex(){
 vec4 state=INSTANCE_CUSTOM;
 float index=VERTEX.z;
 float a=random2(vec2(index,state.y+.331));
 float b=random2(vec2(index,4.814));
 float c=random2(vec2(index,7.927));
 float d=random2(vec2(index,9.122));
 float t=clamp(state.x*(1.+.65*c)-.14*d,.0,1.);
 float angle=2.39996*index;
 float speed=.51+1.416*a;
 float front=1.-exp(-5.*t);
 vec3 dir=vec3(vec2(cos(angle),sin(angle))*(.12+.374*d),speed);
 vec3 p=dir*front;
 p.y-=.49*t*t;
 vec3 v=dir*5.*(1.-front)-vec3(0.,.98*t,0.);
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 move=(MODELVIEW_MATRIX*vec4(v,0.)).xy;
 float scale=length(MODEL_MATRIX[0].xyz);
 eye.xy+=normalize(vec2(-move.y,move.x)+.0001)*VERTEX.y*scale*(.002+.007*b*b);
 eye.xy+=move*(UV.x-1.)*(.007+.048*c*c);
 POSITION=PROJECTION_MATRIX*eye;
 tint=vec4(COLOR.rgb,state.z*(1.-t)*(1.-t)*(.49+1.88*b)*smoothstep(.0,.038,t));
}
void fragment(){
 float d=abs(UV.y-.5)*2.;
 ALBEDO=tint.rgb*tint.a*UV.x*(1.-d*d);
 ALPHA=1.;
}
