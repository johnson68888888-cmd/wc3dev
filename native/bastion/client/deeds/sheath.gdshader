// Torn flames along both edges of a sword. They lean towards the point and blow off it; their far end lags
// behind a swing.
// Instance: how much burns, more than 1 is hotter, and how far the end lags in the sword's own metres.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
uniform float clock;
const float ROOT=2.9;
const float FIRE=13.5;
varying vec3 own;
varying flat float burn;
void vertex(){
 own=VERTEX;
 burn=INSTANCE_CUSTOM.x;
 float far=clamp((own.y-ROOT)/(FIRE-ROOT),0.,1.2),w=UV.y;
 float lick=swell(vec3(own.y*.75-clock*3.2,own.x,own.z+clock*.7));
 float wave=swell(vec3(own.y*.24-clock*1.8,sign(own.z),5.));
 // NORMAL is the way each flame grows.
 VERTEX+=INSTANCE_CUSTOM.yzw*far*far*(w*.75+.25)+NORMAL*(lick*.5+wave*.35)*w*(far*.7+.5);
}
void fragment(){
 float u=UV.x,w=UV.y;
 // Each flame leans on towards the point as it leaves the edge.
 vec3 q=vec3(own.y*.95-w*.9-clock*1.7,w*1.1-clock*2.6,own.z+sign(own.x)*4.);
 float flow=surge(q*vec3(1.25,.8,1.));
 float fine=swell(q*vec3(3.4,1.7,2.));
 float thin=w*.98-.26+max(1.-burn,0.)*1.3+ebb(.12,0.,u)*.5;
 float left=flow*.62+fine*.26+.34-thin;
 if(left<0.)discard;
 ALBEDO=pale_fire(smoothstep(0.,.5,left)*.85+(1.-w)*.3-w*.1)*((max(burn,1.)-1.)*.35+1.);
}
