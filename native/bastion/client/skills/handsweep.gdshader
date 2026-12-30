// Light smeared behind hands that turn too fast to see. The film ends exactly at each hand.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_add,shadows_disabled,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 f;
varying vec3 dye;
varying vec2 at;
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 at=VERTEX.xy;
}
// A hand smears only where it is bright: its lume disc, its tip and a little of its edge.
float film(float angle,float hand,float span,vec2 marks,float haze,float r){
 float behind=mod(hand-angle,TAU);
 float cover=exp(-behind/max(.05,span*.41))*(1.-smoothstep(span*.8,span*1.3+.01,behind));
 float disc=exp(-abs(r-marks.x)*61.);
 float tip=exp(-abs(r-marks.y)*83.);
 float body=haze*smoothstep(.17,.4,r)*(1.-smoothstep(marks.y-.03,marks.y,r));
 return cover*(disc+.71*tip+body*(1.+3.*exp(-behind*5.)));
}
void fragment(){
 float r=length(at);
 float angle=atan(-at.x,at.y+.00001);
 float grain=.31+.97*cloud(vec2(r*97.,angle*1.3+f.w));
 float minute=film(angle,f.x,min(f.y,5.9),vec2(.561,.781),.071,r);
 float second=film(angle,f.x*2.718,min(f.y*2.718,6.2),vec2(.871,.841),.017,r);
 ALBEDO=dye*grain*(vec3(3.9,2.17,.61)*minute+vec3(.41,1.61,2.47)*second);
 ALPHA=f.z*(1.-smoothstep(.885,.925,r));
}
