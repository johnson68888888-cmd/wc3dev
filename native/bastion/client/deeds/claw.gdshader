// What her claws tear into the air: lines of blood along a crescent, bright inside, each ending where it likes.
// Instance: how much is left 0..1, heat, seed, how many lines.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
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
 float wide=ends*.86*pow(max(run.x,0.),.35)-torn*.16*(1.4-run.x);
 float body=ebb(wide,wide-.16,off);
 if(body<.02)discard;
 float core=wide>.01?ebb(wide*.6,0.,off):0.;
 ALBEDO=(mix(vec3(.1,.001,.004),vec3(1.7,.02,.045),core*run.y)+vec3(1.1,.42,.4)*smoothstep(.75,1.,core)*run.y*run.x)*body;
 ALPHA=body;
}
