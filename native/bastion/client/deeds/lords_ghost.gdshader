// A soul torn out of its body, in the shape of the wraith that cries. Instance: its place and size, its pose, and
// 1 for one wrung out by the father: a rag of grey breath that is torn from its feet up as it goes, its third number.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_back,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/poses.gdshaderinc"
uniform float clock;
varying vec3 own;
varying flat vec2 wrung;
void vertex(){
 vec3 n;
 own=posed(VERTEX_ID,INSTANCE_CUSTOM.x,n);
 wrung=INSTANCE_CUSTOM.yz;
 VERTEX=own;
 NORMAL=n;
}
void fragment(){
 float rim=pow(rim_light(normalize(NORMAL),VIEW),1.47);
 float fleck=surge(vec3(own.xy*20.,own.z*18.-clock*1.9));
 ALBEDO=vec3(.13,.61,1.04)*(rim*.84+smoothstep(-.22,.3,fleck)*.45)+vec3(.031,.119,.313);
 ALPHA=.59;
 if(wrung.x>.5){
  float rag=surge(vec3(own.x*7.,own.y*2.6+clock*.8,own.z*7.));
  float hold=smoothstep(-.12,.2,rag+own.y*.9-.12-wrung.y*.75);
  float lit=pow(rim,1.4)*1.1+smoothstep(.05,.4,fleck)*.12;
  ALBEDO=(vec3(.3,.24,.42)*lit+vec3(.022,.014,.04))*hold;
  // Its face and heart still hold a little of the man.
  ALBEDO+=vec3(.5,.1,.16)*smoothstep(.16,.0,abs(own.y-.68))*rim*.35*hold;
  ALPHA=(.2+.45*rim)*hold;
 }
}
