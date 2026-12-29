// Smoke and flame share the same randomly spaced fissures, including the wind at their mouths.
#include "res://skills/furnace.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
#include "res://skills/auras/clearance.gdshaderinc"
vec3 fissure(float i,float id,mat4 model,out vec3 seed){
 seed=vec3(random2(vec2(i,id+.899)),random2(vec2(i,id+1.08)),random2(vec2(i,id+3.17)));
 float a=2.39996*i+6.31*id+.431*seed.y;
 vec3 p=radius_at(a)*(.692+.172*seed.x+.035*sin(a*4.3));
 vec2 where=terrain_space(p,model).xz;
 p.y=(terrain_at(where)-model[3].y)/model[0].x;
 return p;
}
