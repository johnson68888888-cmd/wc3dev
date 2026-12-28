// The outline of one broken piece of ground: five to seven straight fractures round a middle, never twice the same.
float dice(float a,float b){
 vec3 v=fract(vec3(a,b,a)*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float outline(float angle,float seed){
 float n=5.+floor(3.*dice(seed,.7));
 float r=1.;
 for(float k=0.;k<n;k++){
  float c=cos(angle-6.28318*(k+.62*dice(seed,k+2.3))/n);
  if(c>.05)r=min(r,(.58+.34*dice(seed+3.1,k))/c);
 }
 return r;
}
vec2 yawed(vec2 v,float a){return vec2(v.x*cos(a)+v.y*sin(a),v.y*cos(a)-v.x*sin(a));}
