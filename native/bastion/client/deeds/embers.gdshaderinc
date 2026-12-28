// Heat to light, and the borders of broken ground, value for value as in the web game.
vec3 blaze(float k){
 return mix(vec3(.16,.008,.001),vec3(1.15,.13,.008),smoothstep(.05,.46,k))
  +vec3(1.3,.5,.045)*smoothstep(.42,.82,k)+vec3(.9,1.05,.46)*smoothstep(.8,1.12,k);
}
vec2 strew(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
// Distance to the nearest border between cells.
float border(vec2 x){
 vec2 n=floor(x),f=x-n,mg=vec2(0.),mr=vec2(0.);
 float md=8.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 g=vec2(float(i),float(j)),r=g+strew(n+g)-f;
  float d=dot(r,r);
  if(d<md){md=d;mr=r;mg=g;}
 }
 md=8.;
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
  vec2 g=mg+vec2(float(i),float(j)),r=g+strew(n+g)-f,e=mr-r;
  if(dot(e,e)>.00001)md=min(md,dot((mr+r)*.5,normalize(r-mr)));
 }
 return md;
}
