// Frozen ground: plates of clear ice with white seams creep out from the middle to the rim and melt away in patches.
// It takes the light of day. Custom: age, life, seed, seconds until it has reached the rim.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec2 at;
varying flat vec4 fx;
varying flat float size;
void vertex(){
 fx=INSTANCE_CUSTOM;
 VERTEX.xz*=1.12;
 size=length(MODEL_MATRIX[0].xyz);
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 float side=float(textureSize(terrain,0).x);
 float h=textureLod(terrain,at/side+.5,0.).r;
 VERTEX.y=h+.035-MODEL_MATRIX[3].y;
 float dx=textureLod(terrain,(at+vec2(.5,0.))/side+.5,0.).r-h;
 float dz=textureLod(terrain,(at+vec2(0.,.5))/side+.5,0.).r-h;
 NORMAL=normalize(vec3(-dx*2.,1.,-dz*2.));
}
// Distance to the nearest border between cells, and the cell's own number.
vec2 plates(vec2 p){
 vec2 base=floor(p),f=fract(p),near=vec2(0.),lead=vec2(0.);
 float best=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 g=vec2(float(i),float(j));
  vec2 o=g+vec2(random2(base+g),random2(base+g+37.))-f;
  float d=dot(o,o);
  if(d<best){best=d;near=g;lead=o;}
 }
 float edge=9.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  vec2 g=near+vec2(float(i),float(j));
  vec2 o=g+vec2(random2(base+g),random2(base+g+37.))-f;
  if(dot(o-lead,o-lead)>.0001)edge=min(edge,dot(.5*(lead+o),normalize(o-lead)));
 }
 return vec2(edge,random2(base+near+11.));
}
void fragment(){
 vec2 rel=(UV*2.-1.)*1.12;
 float d=length(rel);
 float n=surf(at*1.7+fx.z);
 float fine=cloud(at*23.);
 vec2 big=plates(at*1.15+(n-.5)*.7+fx.z);
 vec2 small=plates(at*4.3+(n-.5)*1.3);
 float grown=pow(clamp(fx.x/max(fx.w,.01),0.,1.),.62);
 float reach=d+(big.y-.5)*.2+(n-.5)*.22;
 float front=grown*1.0-reach;
 float over=smoothstep(0.,.05,front);
 // It melts from the rim and out of the middle of the plates.
 float gone=smoothstep(fx.y*.5,fx.y,fx.x);
 float held=smoothstep(-.12,.12,1.05-gone*1.5-reach*.42*gone-(n-.5)*.9*gone-(1.-big.x)*.1*gone);
 float seam=1.-smoothstep(.01,.05,big.x);
 float vein=(1.-smoothstep(.015,.08,small.x))*smoothstep(.35,.6,n);
 float hoar=smoothstep(.44,.74,n*.85+fine*.2+smoothstep(.35,1.,d)*.16);
 float white=clamp(seam*.55+vein*.3+hoar*.55,0.,1.);
 ALBEDO=mix(vec3(.035,.11,.19)*(.7+.6*big.y),vec3(.4,.53,.63)*(.78+.24*fine),white);
 ROUGHNESS=mix(.13,.72,white);
 SPECULAR=.55;
 vec2 tilt=vec2(cloud(at*9.+.13)-cloud(at*9.),cloud(at*9.+vec2(0.,.13))-cloud(at*9.))*1.5+(vec2(big.y,fract(big.y*7.))-.5)*.16;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(mat3(INV_VIEW_MATRIX)*NORMAL+vec3(tilt.x,0.,tilt.y)),0.)).xyz);
 float edge=exp(-abs(front)*16.)*(1.-smoothstep(fx.w,fx.w+.3,fx.x));
 EMISSION=vec3(.14,.5,.85)*edge*1.5+vec3(.05,.24,.46)*seam*exp(-fx.x*3.)*1.6;
 ALPHA=over*held*mix(.46,.88,white)*smoothstep(1.12,1.,d);
}
