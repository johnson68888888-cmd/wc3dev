// A gust and its leading feather travel on the same widening helix.
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
vec3 eddy(float n,float id){
 return vec3(random2(vec2(n,id+.71)),random2(vec2(n,.141+id)),random2(vec2(n,9.7+id)));
}
float passage(float t,vec3 seed){
 return fract(seed.x+t*(.357+.317*seed.z));
}
vec3 drift(float age,vec3 seed){
 float a=TAU*seed.z+age*(4.39+3.14*seed.y)+.49*sin(5.7*age+seed.x);
 float r=.427+.253*seed.y+.267*sin(age*3.31+seed.y)-.16*age;
 float h=.073+age*age*(.613+.449*seed.x)+.047*sin(7.3*age+seed.z*16.);
 h+=.043*sin(11.74*age+seed.y*TAU)*sin(PI*age);
 r+=.084*sin(9.14*age+seed.x*2.31);
 return radius_at(a)*r+vec3(.0,h,.0);
}
float length_of_quill(float age,vec3 seed){
 return (.073+.226*pow(seed.z,2.17)+.047*seed.x)*windowed(age,.187);
}
vec3 axis_of_quill(float age,vec3 seed){
 return normalize(drift(age+.002,seed)-drift(age-.002,seed));
}
vec3 calamus(float age,vec3 seed,float extent,vec3 axis){
 return drift(age,seed)-.414*axis*extent;
}
