// Repeatable turbulence and a single black-body ramp for the ember, smoke and ground passes.
float hash21(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float grain(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
}
float turbulence(vec2 p){
 mat2 turn=mat2(vec2(1.66,1.27),vec2(-1.27,1.66));
 return grain(p)*.58+grain(turn*p+4.2)*.28+grain(turn*turn*p)*.14;
}
vec3 heat(float k){
 float t=clamp(k,0.,1.);
 return mix(mix(vec3(.092,.012,.006),vec3(1.32,.073,.007),smoothstep(.06,.55,t)),
  vec3(3.4,1.65,.28),smoothstep(.43,.99,t));
}
