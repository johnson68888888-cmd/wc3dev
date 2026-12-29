// Distance to the nearest plate edge in the two-pass cell search.
float plate_edge(vec2 p,out vec2 base,out vec2 near){
 base=floor(p);
 near=vec2(0.);
 vec2 f=fract(p),lead=vec2(0.);
 float best=9.,edge=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 g=vec2(float(i),float(j));
  vec2 o=g+vec2(random2(base+g),random2(base+g+37.))-f;
  float d=dot(o,o);
  if(d<best){best=d;near=g;lead=o;}
 }
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  vec2 g=near+vec2(float(i),float(j));
  vec2 o=g+vec2(random2(base+g),random2(base+g+37.))-f;
  if(dot(o-lead,o-lead)>.0001)edge=min(edge,dot(.5*(lead+o),normalize(o-lead)));
 }
 return edge;
}
float seams(vec2 p){
 vec2 base,near;
 return plate_edge(p,base,near);
}
