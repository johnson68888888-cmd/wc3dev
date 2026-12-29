// Fire, smoke and light with a body. A ray is followed through the box of the instance as far as the first solid thing
// behind it, so the gas has depth from every side and people stand inside it instead of in front of a picture.
uniform sampler2D depth_map:hint_depth_texture,filter_nearest,repeat_disable;
#include "res://hero/watcher/eddy.gdshaderinc"
uniform vec3 sunward=vec3(-.41,.82,-.41);
global uniform float dusk;
varying flat vec3 eye;
varying flat vec3 extent;
varying flat vec4 fx;
varying flat vec4 dye;
varying flat vec3 ahead;
varying vec3 spot;
varying vec3 far;

#include "res://falloff.gdshaderinc"
float speck(vec2 p){return fract(52.9829*fract(dot(p,vec2(.06711,.00584))));}

// Entry and exit as shares of the way to the back wall. `wall` is the share at which something solid stands.
bool passes(vec3 way,float wall,out float a,out float b){
 vec3 u=(-1.-eye)/way;
 vec3 v=(1.-eye)/way;
 vec3 lo=min(u,v);
 vec3 hi=max(u,v);
 a=max(max(lo.x,lo.y),max(lo.z,0.));
 b=min(min(hi.x,hi.y),min(hi.z,min(1.,wall)));
 return b>a;
}
// One temperature ramp: dull red, orange, a small yellow heart.
vec3 blaze(float t){
 vec3 c=mix(vec3(.09,.007,.001),vec3(.95,.1,.006),smoothstep(.06,.4,t));
 c=mix(c,vec3(2.5,.62,.04),smoothstep(.36,.68,t));
 return mix(c,vec3(4.3,2.1,.36),smoothstep(.7,1.05,t));
}
vec3 daylight(vec3 c){return c*mix(1.,.3,dusk);}
