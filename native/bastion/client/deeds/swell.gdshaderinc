// The web game's gradient noise, value for value: MaterialX corners hashed with lookup3, and four octaves of it.
global uniform float dusk;
float slope(uint h,vec3 d){
 h&=15u;
 float u=h<8u?d.x:d.y;
 float v=h<4u?d.y:(h==12u||h==14u?d.x:d.z);
 return ((h&1u)==0u?u:-u)+((h&2u)==0u?v:-v);
}
uint spin(uint v,int k){return (v<<uint(k))|(v>>uint(32-k));}
uint scramble(ivec3 q){
 uvec3 h=uvec3(q)+0xdeadbeefu+25u;
 h.z=(h.z^h.y)-spin(h.y,14);
 h.x=(h.x^h.z)-spin(h.z,11);
 h.y=(h.y^h.x)-spin(h.x,25);
 h.z=(h.z^h.y)-spin(h.y,16);
 h.x=(h.x^h.z)-spin(h.z,4);
 h.y=(h.y^h.x)-spin(h.x,14);
 h.z=(h.z^h.y)-spin(h.y,24);
 return h.z;
}
float swell(vec3 p){
 vec3 c=floor(p),f=p-c;
 vec3 w=f*f*f*(f*(f*6.-15.)+10.);
 float sum=0.;
 for(int i=0;i<8;i++){
  ivec3 at=ivec3(i&1,(i>>1)&1,i>>2);
  vec3 s=vec3(at);
  vec3 k=mix(1.-w,w,s);
  sum+=slope(scramble(ivec3(c)+at),f-s)*k.x*k.y*k.z;
 }
 return sum*.982;
}
float surge(vec3 p){
 float s=0.,a=.5;
 for(int i=0;i<4;i++){
  s+=swell(p)*a;
  p=p*2.02+vec3(1.7,9.2,3.1);
  a*=.5;
 }
 return s;
}
// Falls from 1 at `b` to 0 at `a`, for edges written the other way round.
float ebb(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float dim(float night){return mix(1.,night,dusk);}
