// Smoke and flame share the same randomly spaced fissures, including the wind at their mouths.
#include "res://skills/furnace.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
vec3 fissure(float i,float id,mat4 model,out vec3 seed){
 seed=vec3(random2(vec2(i,id+.899)),random2(vec2(i,id+1.08)),random2(vec2(i,id+3.17)));
 float a=2.39996*i+6.31*id+.431*seed.y;
 vec3 p=radius_at(a)*(.23+.553*seed.x);
 vec2 where=(model*vec4(p,1.)).xz;
 p.y=(terrain_at(where)-model[3].y)/length(model[1].xyz);
 return p;
}
