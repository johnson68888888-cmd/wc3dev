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
 // Thrown blood and not a tube: it swells and pinches along its way, and its ends go to drops.
 float beads=swell(vec3(u*11.+chance*9.,lane*.7,run.z));
 float far=abs(u);
 float wide=ends*(.5+.36*chance)*pow(max(run.x,0.),.35)-torn*.3*(1.4-run.x)+beads*(.12+.6*far*far);
 float body=ebb(wide,wide-.16,off);
 if(body<.02)discard;
 float x=(fract(lane)-.5)*2./max(wide,.05);
 // Round and wet: dark to its sides, one broken line of light along its shoulder.
 float round_=sqrt(max(1.-x*x,0.));
 float shine=ebb(.2,0.,abs(x+.38+beads*.3))*smoothstep(.05,.45,swell(vec3(u*7.-clock*1.5,floor(lane)*3.1,run.z)));
 ALBEDO=(mix(vec3(.03,.0004,.001),vec3(.36,.003,.008)*(.5+run.y*.3),pow(round_,4.)*(torn*1.1+.1))+vec3(1.1,.34,.32)*shine*run.y*run.x)*body;
 ALPHA=body;
}
