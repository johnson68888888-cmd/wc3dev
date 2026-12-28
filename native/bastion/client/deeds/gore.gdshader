// A drop of bile or blood. Its ripples follow the world, so that a thrown one seems to turn over.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/wet.gdshaderinc"
varying vec3 own;
varying vec3 spot;
varying flat float hot;
void vertex(){
 own=VERTEX;
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){
 float fine=swell(spot*2.6);
 ALBEDO=thick(surge(own*1.9),fine,hot);
 ROUGHNESS=.36+abs(fine)*.3;
}
