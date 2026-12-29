// Animate each fire on the battle clock so rewinds and pauses preserve its shape.
// Row fields are place, reach, height, current and previous strength, seed and x/z rewind.
// The rest describe the fuel, strength change time, surface direction and number of tongues.
// What burns: 0 open ground, 1 a bowl, 2 the skin of a building, 3 a tree, 4 a body.
#include "res://fire/tongue.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform float clock;
uniform float backtime=0.;
global uniform vec3 gale;
global uniform float dusk;
float slow(vec2 p){return fibre_at(p,1.);}
// Soot red, orange, yellow. Only the thickest and lowest part comes near white.
vec3 glow(float k){
 vec3 c=mix(vec3(.16,.006,.001),vec3(.95,.085,.005),smoothstep(.0,.36,k));
 c=mix(c,vec3(1.7,.4,.018),smoothstep(.32,.74,k));
 return mix(c,vec3(2.35,1.05,.1),smoothstep(.8,1.35,k));
}
// `cool` 0..1: the ones at the rim and behind burn red, or a sheaf of them is one bright board.
vec4 lick(vec4 flow,float u,float power,float cool){
 vec3 t=tongue(flow,u,power);
 return vec4(glow(t.x-.62*cool)*t.y*(1.-.72*t.z),t.y*mix(.8,.7,t.z));
}
