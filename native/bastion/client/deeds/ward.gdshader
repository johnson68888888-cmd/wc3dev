// A wall of magic: a skin of hexagons on part of a ball, all but unseen until something strikes it. The rim it stands
// on shows how far it reaches.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
// Yaw, half width in radians, how far it stands.
uniform vec3 life;
uniform vec3 hue;
// 1 at once, .32 for one that stands over a town for minutes.
uniform float calmness=1.;
uniform vec4 dents[8];
varying vec3 own;
void vertex(){own=VERTEX;}
float cells(vec2 p){
 vec2 s=vec2(1.,1.7320508);
 vec2 a=(fract(p/s)-.5)*s,b=(fract(p/s+.5)-.5)*s;
 vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
 return .5-max(q.x,dot(q,vec2(.5,.8660254)));
}
void fragment(){
 vec3 p=normalize(own);
 float off=atan(p.x,p.z)-life.x;
 float turn=abs(atan(sin(off),cos(off)));
 float reach=life.y*life.z;
 float side=ebb(.03,-.03,turn-reach);
 float line=ebb(.07,.01,cells(vec2(atan(p.x,p.z)*6.,asin(p.y)*6.6)));
 float graze=grazing(normalize(NORMAL),VIEW);
 float struck=0.;
 for(int k=0;k<8;k++){
  float far=length(p-dents[k].xyz),age=dents[k].w;
  struck+=exp(abs(far-age*1.1)*-13.)*ebb(.8,0.,age)*.7+exp(far*-5.5)*ebb(.5,0.,age)*.9;
 }
 float rim=life.y<3.2?exp(abs(turn-reach)*-22.)*.9:0.;
 float shimmer=swell(p*4.+vec3(0.,clock*.5,0.))*.5+.5;
 float calm=pow(graze,3.)*.32+line*.05*shimmer+exp(p.y*-26.)*.7*.55+rim;
 float power=(calm*calmness+struck*(line*1.5+.3))*side*smoothstep(0.,.02,p.y);
 ALBEDO=hue*power+vec3(.9)*struck*line*side*.7;
 ALPHA=min(power*.12,.4);
}
