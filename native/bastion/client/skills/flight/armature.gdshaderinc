// Each pommel seats in one moving cross brace. The three curved rails carry overlapping plates on both faces.
#include "res://skills/flight/motion.gdshaderinc"
const vec2 pin[13]=vec2[](
 vec2(.479,.299),vec2(.931,.31),vec2(.857,.382),vec2(.889,.741),vec2(.734,.593),
 vec2(.657,.673),vec2(.538,.79),vec2(.389,.819),vec2(.241,.938),vec2(.336,.09),
 vec2(.417,.081),vec2(.267,.632),vec2(.416,.476));
vec3 rail_at(float s,float drop,float relief,float t,float gait){
 float bow=sin(PI*s);
 float x=.015+2.218*s;
 float high=.021+1.556*s+.586*bow;
 float low=.008+1.27*s*s-.269*bow;
 float y=mix(high,low,drop);
 float z=-.026-.819*s-.174*bow+(.172+.129*bow)*relief*smoothstep(.0,.21,s);
 float wind=.751*max(-gait,.0)+.125*max(gait,.0)+.073*sin(t*2.17-.53*s);
 float air=.165*max(gait,.0)*cos(t*6.9046-2.23-.71*s);
 vec2 position=turn2(vec2(x,y),.061*sin(t*2.63-.73*s)+air);
 vec2 arc=turn2(vec2(position.x,z),-wind);
 return vec3(arc.x,position.y,arc.y);
}
