// The pulse accelerates rivulets, then breaks the capillaries into individual beads.
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
vec3 tributary(float i,float id){
 float spoke=fract(i*.251+.371133*id+.161*random2(vec2(i,id+.33)));
 return vec3(random2(vec2(i+id,17.17)),random2(vec2(i,id+.821)),spoke);
}
float beat(vec3 seed,float time){
 float age=fract(time+.27*seed.y+.314*floor(seed.z*3.));
 return age*age*(1.44-.44*age);
}
// The free stream bends with the bearer. Its first point is bound to an individual mark in the terrain.
vec3 origin_of(vec3 seed,mat4 model){
 float r=model[0].x;
 vec3 p=model[3].xyz+radius_at(seed.z*TAU)*r*(.297+.349*seed.x);
 p.y=terrain_at(p.xz)+.021;
 return p;
}
vec3 vein(vec3 seed,float u,float t,vec3 start,mat4 model){
 float r=model[0].x;
 vec3 goal=model[3].xyz+vec3(model[0].z,model[0].y+.541*r,model[1].z);
 float pull=pow(unit(u),1.32);
 vec3 p=mix(start,goal,pull);
 float lift=sin(PI*u);
 float phase=u*(3.12+seed.y*2.67)+seed.z*TAU;
 float sway=sin(6.831*u+t*2.481+seed.y*10.);
 float spin=phase+u*.581*sway;
 float reach=(.059+.164*seed.y+.036*sway)*lift;
 p+=radius_at(spin)*(reach*r);
 p.y+=r*lift*(.083+.216*seed.y+.044*sin(7.131*u-t*4.11+6.4*seed.x));
 return p;
}
vec3 ichor(float rim,float shine,float along){
 vec3 body=vec3(.127,.0004,.008);
 vec3 red=vec3(1.357,.004,.047)*(.17+.76*along);
 vec3 blood=mix(body,red,.143+.821*rim);
 return blood+vec3(.791,.016,.047)*pow(unit(rim),5.)+vec3(1.781,1.06,.97)*shine;
}
