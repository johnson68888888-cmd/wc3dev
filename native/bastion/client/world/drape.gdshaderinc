// Anything laid on the ground follows it: the same height field the bodies stand on.
uniform sampler2D height_map : filter_linear,repeat_disable;
uniform float span = 192.;
#include "res://world/elevation.gdshaderinc"
// Metres one pixel covers at this distance from the eye.
float pixel_at(float far,float scale,float rows){return 2.*far/(scale*rows);}
// Bias projected effects towards the eye so the ground never shows through them.
vec3 draped(vec2 pos,float lift,float bias,vec3 camera,mat4 view){
 vec3 p=vec3(pos.x,elevation(pos)+lift,pos.y);
 p+=normalize(camera-p)*bias;
 return (view*vec4(p,1.)).xyz;
}
