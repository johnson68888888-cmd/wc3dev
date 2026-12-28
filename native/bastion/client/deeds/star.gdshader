// The little sun: boiling plasma that turns with its ball, drawn out into bands when it whirls.
shader_type spatial;
render_mode unshaded,blend_mix,cull_back,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
// Heat, 0..1 of it gone, whirl.
uniform vec3 life;
varying vec3 own;
void vertex(){own=normalize(VERTEX);}
void fragment(){
 float facing=clamp(dot(normalize(NORMAL),VIEW),0.,1.);
 vec3 p=own*mix(vec3(2.6),vec3(5.5,1.3,1.3),life.z);
 float flow=surge(p+vec3(0.,clock*.35,0.));
 float cell=surge(p*2.3+flow*1.9-vec3(clock*.5,0.,0.));
 float hot=smoothstep(-.3,.55,flow*.75+cell*.75);
 vec3 crust=mix(vec3(.42,.07,.01),vec3(1.7,.62,.1),smoothstep(0.,.45,hot));
 float rim=pow(1.-facing,2.4);
 ALBEDO=(mix(crust,vec3(2.5,1.95,1.15),smoothstep(.4,.95,hot))+vec3(1.9,1.1,.42)*rim)*life.x;
 // It goes out in holes that eat through its fire, never as an empty shell.
 float thin=smoothstep(life.y-.08,life.y+.2,hot*.8+rim*.12);
 ALPHA=mix(1.,thin*(1.-life.y),smoothstep(0.,.05,life.y));
}
