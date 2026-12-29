// The same gilded spar moves the carved blade and all the brackets pinned into its spine.
#include "res://skills/flight/motion.gdshaderinc"
vec3 rail_at(float s,float height,float relief,float t,float gait){
 float x=.112+1.844*s;
 float y=.146+height*1.52+.41*x;
 float z=-.239-relief*3.27-.043*s;
 float wind=.743*max(-gait,.0)+.127*max(gait,.0)+.073*sin(t*2.17-.53*s);
 float air=.187*max(gait,.0)*cos(t*6.9046-2.23-.71*s);
 vec2 position=turn2(vec2(x,y),.068*sin(t*2.63-.73*s)+air);
 vec2 arc=turn2(vec2(position.x,z),-wind);
 return vec3(arc.x,position.y,arc.y);
}
