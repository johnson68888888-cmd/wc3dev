// Blood, offshoots and suspended drops follow the same two endpoints and accelerated middle arc.
vec3 artery(float u,vec4 f){
 float id=f.w;
 float k=sin(u*PI);
 float wave=u*7.48+id*5.173-f.x*4.19;
 float curve=.153+.143*id+.079*sin(u*2.87+.36*id);
 float surge=sin(u*11.3-f.x*8.1+id*2.72);
 float x=sin(wave)*.116+.073*(id-1.);
 float y=curve+.117*cos(wave)+.021*surge;
 return vec3(x*k,y*k,u);
}
float density(float u,float age){
 float thread=.73+.23*sin(18.47*u-14.071*age)+.11*cos(51.32*u-age*21.047);
 return max(.031,thread);
}
