// The corona torn off the rim of the black sun, on a card behind it whose half width is 1 with the rim at .36.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform vec3 life;
uniform vec4 seat;
// Drawn nearer to the eye and smaller by as much, so that the ground does not cut it off.
void vertex(){
 vec3 at=(VIEW_MATRIX*vec4(seat.xyz,1.)).xyz;
 VERTEX=(at+vec3(VERTEX.xy*seat.w,0.))*(1.-min(seat.w/length(at),.6));
}
void fragment(){
 vec2 p=UV*2.-1.;
 float d=length(p),t=life.x;
 vec2 way=p/max(d,.01);
 float tongue=surge(vec3(way*2.3,d*2.2-t*.9))*.5+.5;
 float hair=swell(vec3(way*11.,d*1.4-t*.6))*.5+.5;
 float out_=max(d-.36,0.);
 float body=exp(out_/(tongue*tongue*.75+.1)*-3.2)*(hair*.7+.45);
 float ring=ebb(.022,0.,abs(d-.364));
 float edge=ebb(1.,.7,d)*smoothstep(.33,.36,d);
 vec3 hot=mix(vec3(1.3,.34,.04),vec3(2.,1.5,.85),exp(out_*-9.));
 ALBEDO=(hot*body+vec3(2.1,1.7,1.1)*ring)*edge*life.y*(1.-life.z);
 ALPHA=clamp(body*edge*.25*(1.-life.z),0.,1.);
}
