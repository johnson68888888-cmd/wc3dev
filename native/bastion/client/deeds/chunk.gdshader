// Loose rock: a lump split off along flat breaks, every seed another shape. The breaks are found in every pixel, so the
// edges stay sharp at any size. Custom: heat, where it came from (x, z), seed. Some are clods of the soil there.
shader_type spatial;
#include "res://deeds/torn.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
// A tooth: broken off at the foot, drawn out to a point.
uniform bool tooth=false;
uniform float scale=.62;
varying vec3 own;
varying flat vec3 size;
varying flat vec4 fx;
varying flat mat3 turn;
vec4 plane(float k,float seed){
 float a=6.28318*chance(k+.5,seed+.3),u=chance(k+7.,seed+2.)*2.-1.;
 if(tooth){
  a=6.28318*(k+.75*chance(k,seed))/8.;
  // Two cuts of eight take the shoulder off.
  u=k<6.?.1+.24*chance(k+1.,seed):.5+.25*chance(k,seed);
  float r=sqrt(1.-u*u);
  return vec4(cos(a)*r,u,sin(a)*r,(k<6.?.3:.52)+.13*chance(k+3.,seed));
 }
 // Even directions, nudged: no two cuts alike and none left out.
 float even=(k+.5)/11.*2.-1.;
 u=clamp(even+.24*u,-.98,.98);
 a=k*2.4+1.5*chance(k+.5,seed);
 float r=sqrt(1.-u*u);
 return vec4(cos(a)*r,u,sin(a)*r,.52+.42*chance(k+3.,seed+5.));
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 vec3 d=normalize(VERTEX);
 float r=tooth?9.:1.05;
 if(tooth)r=min(r,d.y<-.01?.62/-d.y:9.);
 for(float k=0.;k<(tooth?8.:11.);k++){
  vec4 q=plane(k,fx.w);
  float c=dot(d,q.xyz);
  if(c>.04)r=min(r,q.w/c);
 }
 own=d*min(r,1.6);
 VERTEX=own*scale;
 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 turn=mat3(MODEL_MATRIX[0].xyz/size.x,MODEL_MATRIX[1].xyz/size.y,MODEL_MATRIX[2].xyz/size.z);
}
void fragment(){
 vec3 d=normalize(own);
 float a=9.,b=9.;
 vec3 n=d;
 for(float k=0.;k<(tooth?8.:11.);k++){
  vec4 q=plane(k,fx.w);
  float c=dot(d,q.xyz);
  float r=c>.04?q.w/c:9.;
  if(r<a){b=a;a=r;n=q.xyz;}else b=min(b,r);
 }
 vec3 p=own*scale*size+fx.w*1.37;
 float coarse_=grain(p*.33,n),fine_=grain(p*1.1,n),dust=grain(p*3.7,n);
 vec4 w=land_at(fx.yz);
 // Stone from under a road or a hill is mostly stone, from under a meadow half of it is earth.
 float clod=tooth?0.:step(chance(fx.w,8.8),.28+.25*w.r)*(1.-w.b);
 vec3 wall=bedrock(p,n);
 float l=dot(wall,vec3(.33));
 vec3 rock=mix(vec3(l),wall,.7)*vec3(1.55,1.43,1.3)*(.6+.75*dust)*(.8+.4*chance(fx.w,1.));
 vec3 clay=textureLod(fine_alb,vec3(p.xz*.5+p.y*.7,0.),1.).rgb;
 vec3 earth=clay*clay*vec3(.8,.72,.64)*(.4+.8*fine_);
 // Fresh edges are paler, and soil still sticks to the hollows.
 float edge=1.-smoothstep(.0,.05,b-a+.02*(fine_-.5));
 vec3 c=mix(rock*(1.+.35*edge),earth,max(clod,.8*smoothstep(.52,.66,coarse_)));
 if(rainy)c*=.7;
 vec3 lay=normalize(turn*(n/size));
 vec3 bump=vec3(dust-.5,l-.3,fine_-.5);
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(lay+turn*bump*mix(.55,1.1,clod)),0.)).xyz);
 ALBEDO=c;
 ROUGHNESS=.93;
 SPECULAR=.14;
 float k=fx.x*(tooth?1.-smoothstep(-.35,.35,own.y+.6*(coarse_-.5)):1.);
 if(k>.02){
  float seam=1.-smoothstep(.0,.03,abs(coarse_-.5+.12*(fine_-.5)));
  float under=smoothstep(.2,1.,-lay.y);
  float heat=max(seam*smoothstep(.05,.6,k)*min(k,1.),under*min(k,1.)*.45*fine_);
  EMISSION=blaze(heat)*smoothstep(.02,.25,heat)*1.4;
 }
}
