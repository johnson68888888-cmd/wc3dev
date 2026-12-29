// A vertex of a baked body between two of its poses, and which way it looks.
#include "res://deeds/frames.gdshaderinc"
vec3 posed(int id,float key,out vec3 n){
 int f=int(key);
 float t=fract(key);
 vec4 here=frame(id,f),next=frame(id,f+1);
 n=normalize(mix(unfold(here.w),unfold(next.w),t));
 return mix(here.xyz,next.xyz,t);
}
