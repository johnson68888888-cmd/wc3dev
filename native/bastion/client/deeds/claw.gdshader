// What her claws tear into the air: lines of blood along a crescent, bright inside, each ending where it likes.
// Instance: how much is left 0..1, heat, seed, how many lines.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://threads.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
uniform sampler2D back:hint_screen_texture,filter_linear,repeat_disable;
varying flat vec4 run;
void vertex(){run=INSTANCE_CUSTOM;}
void fragment(){
 float u=UV.x*2.-1.;
 float lane=(UV.y+swell(vec3(u*2.,run.z,1.))*.02)*run.w;
 float off=abs(fract(lane)-.5)*2.;
 float chance=sin(floor(lane)*12.9+run.z)*.5+.5;
 float ends=ebb(1.,chance*.3+.35,abs(u));
 float torn=surge(vec3(u*6.,lane*2.,run.z+clock*2.))*.5+.5;
 // It thins to nothing instead of fading.
 // Thrown blood and not a tube: it swells and pinches along its way, and its ends go to drops.
 float beads=swell(vec3(u*11.+chance*9.,lane*.7,run.z));
 float far=abs(u);
 float wide=ends*(.5+.36*chance)*pow(max(run.x,0.),.35)-torn*.3*(1.4-run.x)+beads*(.12+.6*far*far);
 float body=ebb(wide,wide-.16,off);
 if(body<.02)discard;
 float x=(fract(lane)-.5)*2./max(wide,.05);
 // A sheet of blood drawn out so fast that it splits along its way: threads, holes between them, drops at the ends.
 float slip=u*4.2-clock*2.6;
 float n=swell(vec3(slip,x*1.3,run.z+floor(lane)*3.1));
 float fine=swell(vec3(slip*1.7+n,x*4.6+n*1.5,run.z+5.));
 float hair=swell(vec3(slip*2.3,x*12.+fine*2.,run.z+11.));
 float whole=n*.5+fine*.55+hair*.3+.62-abs(x)*.5-far*.35-(1.-run.x)*.7;
 float cover=body*smoothstep(0.,.13,whole);
 if(cover<.02)discard;
 float thin=ebb(.42,.05,whole);
 float ridge=filament(fine*.8+hair*.4,5.,2.);
 // Through the thin places the ground shows, stained; where it is thick it is nearly black.
 vec3 seen=texture(back,SCREEN_UV+vec2(n,fine)*.012).rgb;
 vec3 deep=mix(vec3(.018,.0002,.0006),vec3(.14,.0015,.004),clamp(thin*.7+fine*.4,0.,1.));
 vec3 ink=mix(deep,seen*vec3(.75,.05,.06),thin*.62);
 ALBEDO=(ink+vec3(.5,.03,.03)*ridge*(.25+run.y*.3)+vec3(.6,.34,.32)*ridge*ridge*smoothstep(.1,.5,-x)*.4)*cover;
 ALPHA=cover*(1.-.2*thin);
}
