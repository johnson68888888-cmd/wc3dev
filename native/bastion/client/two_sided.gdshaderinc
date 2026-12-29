// Trust the visible face when triangles are wound inconsistently.
#include "res://relief.gdshaderinc"
vec3 visible_relief(vec3 point,vec3 n,vec3 eye,vec2 uv,vec2 b,float min_z){
 vec3 px=dFdx(point),py=dFdy(point);
 vec3 face=normalize(cross(py,px));
 face*=sign(dot(face,eye));
 if(dot(n,face)<0.)n=-n;
 return relief_normal(px,py,uv,n,b,min_z);
}
