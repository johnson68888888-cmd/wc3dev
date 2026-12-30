// Short compression front. Refract along the projected radius and break the hot edge into streaks of vapour.
shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D background:hint_screen_texture,filter_linear,repeat_disable;
varying flat vec4 shock;
varying flat vec3 tone;
varying flat vec2 origin;
void vertex(){
 shock=INSTANCE_CUSTOM;
 tone=COLOR.rgb;
 vec4 centre=PROJECTION_MATRIX*MODELVIEW_MATRIX[3];
 origin=.5+.5*centre.xy/max(.01,centre.w);
 VERTEX.xy*=2.;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float r=length(p);
 if(r>1. || r<.013)discard;
 vec2 dir=p/r;
 float t=shock.x;
 vec2 at=dir*(2.37+.36*t)+shock.w;
 float n=surf(at+vec2(t*.391,-t*.962));
 float breakage=surf(at*4.3-vec2(r*7.193,t*2.34));
 float spread=1.-pow(1.-t,2.341);
 float limit=.126+.789*spread;
 float d=r-limit-(.027+.132*spread)*(n-.5);
 float w=.018+.048*t+.007*breakage;
 float crest=d/w;
 float front=exp(-crest*crest);
 float trough=exp(-abs(crest+1.73)*.576);
 float power=shock.y*(1.-smoothstep(.0,1.,t));
 float haze=clamp(n*.97+breakage*.73-.25,0.,1.);
 vec2 slope=SCREEN_UV-origin;
 vec2 shift=slope*(front*.14-trough*.096)*power*haze;
 vec3 behind=textureLod(background,clamp(SCREEN_UV-shift,vec2(.001),vec2(.999)),.0).rgb;
 float fog=(.091*trough+.282*front)*(.46+.8*breakage);
 float arc=exp(-abs(crest)*5.)*smoothstep(.41,.77,n+breakage*.213);
 ALBEDO=behind+tone*(fog+arc*.817)*shock.z;
 ALPHA=clamp(power*(front+.814*trough)*haze,0.,.91);
}
