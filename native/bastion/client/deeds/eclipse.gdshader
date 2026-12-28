// The black sun: a ball that swallows light.
shader_type spatial;
render_mode unshaded,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
// Seconds, heat of the rim, how much of the corona is gone.
uniform vec3 life;
varying vec3 own;
void vertex(){own=normalize(VERTEX);}
void fragment(){
 float away=1.-clamp(dot(normalize(NORMAL),VIEW),0.,1.);
 float flow=surge(own*vec3(3.,5.5,3.)+vec3(0.,life.x*.5,life.x*.2));
 vec3 light=vec3(1.9,1.2,.5)*pow(away,5.)*1.6+vec3(1.5,.5,.1)*ebb(.07,0.,abs(flow))*(pow(away,2.2)*.8+.05);
 ALBEDO=light*life.y+vec3(.004,.003,.008);
}
