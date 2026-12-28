// Flat breaks through a body of rock or glass. One seed gives one set of them, in the vertices and in every pixel.
float chance(float a,float b){
 vec3 v=fract(vec3(a,b,a)*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
// Eight round a tooth that is broken off at the foot and drawn out to a point. The last two take its shoulders off.
vec4 flank(float k,float seed){
 float a=6.28318*(k+.75*chance(k,seed))/8.;
 float u=k<6.?.1+.24*chance(k+1.,seed):.5+.25*chance(k,seed);
 float r=sqrt(1.-u*u);
 return vec4(cos(a)*r,u,sin(a)*r,(k<6.?.3:.52)+.13*chance(k+3.,seed));
}
// Eleven round a lump: even directions, nudged, no two cuts alike and none left out.
vec4 facet(float k,float seed){
 float u=clamp((k+.5)/11.*2.-1.+.24*(chance(k+7.,seed+2.)*2.-1.),-.98,.98);
 float a=k*2.4+1.5*chance(k+.5,seed),r=sqrt(1.-u*u);
 return vec4(cos(a)*r,u,sin(a)*r,.52+.42*chance(k+3.,seed+5.));
}
// How far a tooth reaches along `d`.
float tooth_at(vec3 d,float seed){
 float r=d.y<-.01?.62/-d.y:9.;
 for(float k=0.;k<8.;k++){
  vec4 q=flank(k,seed);
  float c=dot(d,q.xyz);
  if(c>.04)r=min(r,q.w/c);
 }
 return min(r,1.6);
}
// The break that `d` points at, and how near it is to the next one.
vec4 tooth_face(vec3 d,float seed){
 float a=9.,b=9.;
 vec3 n=vec3(0.,-1.,0.);
 for(float k=0.;k<8.;k++){
  vec4 q=flank(k,seed);
  float c=dot(d,q.xyz);
  float r=c>.04?q.w/c:9.;
  if(r<a){b=a;a=r;n=q.xyz;}else b=min(b,r);
 }
 return vec4(n,b-a);
}
// Twelve breaks of a grown crystal, half a unit up and down: six sides, and six that meet in a tip off its middle.
vec4 grown(float k,float seed){
 bool cap=k>5.;
 float a=1.0472*(cap?k-6.:k)+seed*1.7+(cap?.0:.22*(chance(k,seed)-.5));
 return cap?vec4(cos(a)*.86,.51,sin(a)*.86,.255+.075*chance(k,seed+3.)):vec4(cos(a),0.,sin(a),.1+.06*chance(k,seed+1.));
}
float grown_at(vec3 d,float seed){
 float r=d.y<-.01?.5/-d.y:9.;
 for(float k=0.;k<12.;k++){
  vec4 q=grown(k,seed);
  float c=dot(d,q.xyz);
  if(c>.02)r=min(r,q.w/c);
 }
 return min(r,.8);
}
vec4 grown_face(vec3 d,float seed){
 float a=9.,b=9.;
 vec3 n=vec3(0.,-1.,0.);
 for(float k=0.;k<12.;k++){
  vec4 q=grown(k,seed);
  float c=dot(d,q.xyz);
  float r=c>.02?q.w/c:9.;
  if(r<a){b=a;a=r;n=q.xyz;}else b=min(b,r);
 }
 return vec4(n,b-a);
}
