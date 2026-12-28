// What a broken piece of the land is made of: the paint of the spot it came from on top, turf and soil under that, and
// bedded rock below. Grain is laid on from three sides in metres, so it never stretches.
#include "res://world/layers.gdshaderinc"
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
uniform sampler2D cliff:source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D weights:filter_linear,repeat_disable;
uniform sampler2D realm:filter_linear,repeat_disable;
uniform float wide=256.;
// The square before the keep is painted apart from the roads.
uniform vec2 square;
uniform float reach=0.;
uniform bool tundra=false;
uniform bool rainy=false;
const vec2 REALMS[5]={vec2(2.,9.),vec2(3.,9.),vec2(4.,9.),vec2(5.,10.),vec2(6.,10.)};
float chance(float a,float b){
 vec3 v=fract(vec3(a,b,a)*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
vec4 land_at(vec2 p){
 vec4 w=texture(weights,p/wide+.5);
 w.b=texture(weights,(p-square)/wide+.5).b;
 w.rg*=1.-w.b;
 return w;
}
Soil turf(vec2 p,vec4 w){
 Soil s=layered(p,w,0.);
 if(reach>0.){
  vec2 own=texture(realm,p/reach+.5).rg;
  if(own.r>.004){
   vec2 row=REALMS[clamp(int(own.g*255./40.+.5),0,4)];
   vec2 u=p/row.y;
   s=mixed(s,fine(u,row.x,dFdx(u),dFdy(u)),clamp(own.r*2.-.5,0.,1.));
  }
 }
 s.a.rgb=s.a.rgb*s.a.rgb*(w.a*.36+.82);
 if(tundra)s.a.rgb=mix(s.a.rgb,vec3(.33,.4,.51)*(.78+.44*w.a),(1.-w.b*.6)*mix(1.,w.a,.35));
 return s;
}
// Rock in metres `p`, seen along `n`: the land's own cliffs, brought from three sides.
vec3 bedrock(vec3 p,vec3 n){
 vec3 k=pow(abs(n),vec3(4.));
 k/=k.x+k.y+k.z;
 vec2 a=p.zy*vec2(.11,.34),b=p.xz*vec2(.11,.34),c=p.xy*vec2(.11,.34);
 // Only the wall itself, not the scree at its foot.
 a.y=.08+.66*abs(fract(a.y*.5)*2.-1.);
 b.y=.08+.66*abs(fract(b.y*.5)*2.-1.);
 c.y=.08+.66*abs(fract(c.y*.5)*2.-1.);
 return texture(cliff,a).rgb*k.x+texture(cliff,b).rgb*k.y+texture(cliff,c).rgb*k.z;
}
float grain(vec3 p,vec3 n){
 vec3 k=abs(n)/(abs(n.x)+abs(n.y)+abs(n.z));
 return texture(fibre,p.zy).r*k.x+texture(fibre,p.xz).r*k.y+texture(fibre,p.xy).r*k.z;
}
