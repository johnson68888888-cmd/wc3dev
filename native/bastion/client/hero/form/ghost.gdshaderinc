// Where a ghost's body is in its pose and where the mist has eaten it away.
#include "res://skills/fibre.gdshaderinc"
#include "res://deeds/frames.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform float clock;
varying flat vec4 fx;
varying vec3 own;
void vertex(){
 fx=INSTANCE_CUSTOM;
 int f=int(fx.x);
 float t=fract(fx.x);
 int g=t>.001?(f%20==19?f-19:f+1):f;
 vec4 a=frame(VERTEX_ID,f),b=frame(VERTEX_ID,g);
 VERTEX=mix(a.xyz,b.xyz,t);
 NORMAL=normalize(mix(unfold(a.w),unfold(b.w),t));
 own=VERTEX;
 // Its cloth and its lower half drift.
 if(fx.z<.5){
  float low=1.-smoothstep(.2,1.1,own.y);
  VERTEX.xz+=low*.09*vec2(sin(own.y*5.+clock*1.7),cos(own.y*4.2+clock*1.4));
 }
}
float eaten(vec3 p){return fx.w>8.?-1.:fx.z<.5?1.05-smoothstep(.34,1.12,p.y+.35*max(0.,abs(p.x)-.3))*1.08:1.-fx.y;}
bool worn(out float n){
 n=cloud(own.xy*3.3+vec2(own.z*2.1,-clock*.32))*.65+cloud(own.zy*7.1+vec2(clock*.2,-clock*.6))*.35;
 return n<eaten(own);
}
