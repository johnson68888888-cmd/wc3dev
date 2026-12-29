// The pulse accelerates rivulets, then breaks the capillaries into individual beads.
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
vec3 tributary(float i,float id){
 float spoke=fract(i*.618034+.137*id+.11*random2(vec2(i,id+.33)));
 return vec3(random2(vec2(i+id,17.17)),random2(vec2(i,id+.821)),spoke);
}
float beat(vec3 seed,float time){
 float age=fract(time+.27*seed.y+.314*floor(seed.z*3.));
 return age*age*(1.44-.44*age);
}
vec3 vein(vec3 seed,float u,float t){
 float a=seed.z*TAU+u*(1.14+seed.y*1.31)+sin(6.71*u+t*1.73)*.18+t*.29;
 float r=(.47+.36*seed.x)*pow(unit(1.-u),1.08);
 float up=.541*u+sin(u*PI)*(.067+.211*seed.y);
 vec3 p=radius_at(a)*r;
 p.y=up+.031*sin(10.43*u+t*4.7)*sin(PI*u);
 return p;
}
vec3 ichor(float rim,float shine,float along){
 vec3 body=vec3(.178,.001,.012);
 vec3 red=vec3(1.41,.006,.031)*(.12+.88*along);
 vec3 blood=mix(body,red,.213+.787*rim);
 return blood+vec3(1.34,.023,.071)*pow(unit(rim),5.)+vec3(1.84,.897,.81)*shine;
}
