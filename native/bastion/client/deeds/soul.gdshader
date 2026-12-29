// Violet fire that licks up between his ribs and behind his eyes. Instance: how much burns, and how far its
// end lags in the
// metres of the bone it hangs on.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
uniform float clock;
uniform float grain=1.;
uniform float seed=0.;
varying vec3 own;
varying flat float burn;
void vertex(){
 own=VERTEX;
 burn=INSTANCE_CUSTOM.x;
 float v=UV.y;
 float sways=swell(vec3(v*1.6-clock*1.5,seed,clock*.5));
 float curls=swell(vec3(v*3.-clock*2.6,seed+4.,1.));
 VERTEX+=INSTANCE_CUSTOM.yzw*v*v+vec3(curls*.12,0.,sways*.3)*v*1.6/grain;
}
void fragment(){
 float u=UV.x*2.-1.,v=UV.y;
 vec3 q=vec3(u*1.1,v*2.4-clock*2.,own.x*.6+seed);
 float torn=surge(q)*.6+swell(q*vec3(2.4,1.6,1.))*.24;
 // It grows out of the crystal in points, without a hem.
 float foot=ebb(.3,0.,v-u*u*.12);
 float left=torn+.58-(v*.85+foot*1.15+u*u*.55+(1.-burn)*.8);
 if(left<0.)discard;
 ALBEDO=soul_fire(smoothstep(0.,.6,left)-v*.25)*.85;
}
