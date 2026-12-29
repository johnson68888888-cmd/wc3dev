// Seamless band-limited turbulence. Broad eddies and fine grain move in different directions.
#include "res://fibre.gdshaderinc"
float ridges(vec2 p){return 1.-abs(cloud(p)*2.-1.);}
float surf(vec2 p){
 return cloud(p)*.61+.27*cloud(p.yx*2.83+4.71)+.12*cloud(p*7.61);
}
float field(vec3 p){
 return cloud(p.xy+p.z*.46)*.56+cloud(p.zy*1.64+p.x*.28)*.29+.15*cloud(p.xz*3.03+p.y*.54);
}
float vl(vec2 p){return fibre_at(p,0.);}
float broad(vec2 p){return fibre_at(p,3.2);}
#include "res://noise.gdshaderinc"
#include "res://falloff.gdshaderinc"
float windowed(float x,float w){return smoothstep(0.,w,x)*(1.-smoothstep(1.-w,1.,x));}
