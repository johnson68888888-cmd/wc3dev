// Where a ghost's body is in its pose and where the mist has eaten it away.
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform int rows;
uniform int width;
uniform float clock;
varying flat vec4 fx;
varying vec3 own;
vec4 frame(int i,int slot){return texelFetch(poses,ivec2(i%width,i/width+slot*rows),0);}
vec3 unfold(float w){
 uint bits=packHalf2x16(vec2(w,0.))&65535u;
 uint code=(bits&32767u)-1024u+(bits>>15u)*30720u;
 vec2 e=vec2(float(code/247u),float(code%247u))/123.-1.;
 vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
 float t=max(-n.z,0.);
 n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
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
