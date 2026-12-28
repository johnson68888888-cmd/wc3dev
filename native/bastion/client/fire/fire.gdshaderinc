// One kind of fire for the whole field. A raw row says where it burns and how strongly, everything else follows from the
// battle clock, so a rewound or paused moment looks the same twice.
// Row: place and reach; height, strength now and before the last change, seed; way back to the last step on x and z, what
// burns, when the strength changed; which way it leaves the surface, and how many of its tongues are drawn.
// What burns: 0 open ground, 1 a bowl, 2 the skin of a building, 3 a tree, 4 a body.
#include "res://fire/tongue.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float clock;
uniform float backtime=0.;
global uniform vec3 gale;
global uniform float dusk;
float slow(vec2 p){return textureLod(fibre,p*.0625,1.).r;}
float land(vec2 p){return textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r;}
// Soot red, orange, yellow. Only the thickest and lowest part comes near white.
vec3 glow(float k){
 vec3 c=mix(vec3(.16,.006,.001),vec3(.95,.085,.005),smoothstep(.0,.36,k));
 c=mix(c,vec3(1.7,.4,.018),smoothstep(.32,.74,k));
 return mix(c,vec3(2.35,1.05,.1),smoothstep(.8,1.35,k));
}
vec4 lick(vec4 flow,float u,float power){
 vec3 t=tongue(flow,u,power);
 return vec4(glow(t.x)*t.y*(1.-.72*t.z),t.y*mix(.8,.7,t.z));
}
