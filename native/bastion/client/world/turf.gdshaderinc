// Recover the surface of torn ground from its original map position.
const vec2 REALMS[5]={vec2(2.,9.),vec2(3.,9.),vec2(4.,9.),vec2(5.,10.),vec2(6.,10.)};
vec4 land_at(vec2 p){
 vec4 w=texture(weights,p/wide+.5);
 w.b=texture(weights,(p-square)/wide+.5).b;
 w.rg*=1.-w.b;
 return w;
}
Soil turf(vec2 p,vec4 w,float reach_at){
 Soil s=layered(p,w,0.);
 if(reach_at>0.){
  vec2 own=texture(realm,p/reach_at+.5).rg;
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
