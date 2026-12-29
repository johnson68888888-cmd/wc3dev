// A held pose can be the last in the atlas, with no next frame to fetch.
#include "res://deeds/frames.gdshaderinc"
void held_pose(int id,float pose_key,out vec3 point,out vec3 normal){
 int f=int(pose_key);
 float t=fract(pose_key);
 vec4 a=frame(id,f),b=t>.001?frame(id,f+1):a;
 point=mix(a.xyz,b.xyz,t);
 normal=normalize(mix(unfold(a.w),unfold(b.w),t));
}
