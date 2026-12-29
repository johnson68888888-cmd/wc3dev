// The web renderer's own ground layers: colour as square roots with height in alpha, normals with roughness in alpha.
// fine: dirt, grass, cinder, mould, seabed, marble, astral. coarse: forest floor, mud, cobble.
uniform sampler2DArray fine_alb : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2DArray fine_nrm : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2DArray coarse_alb : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2DArray coarse_nrm : filter_linear_mipmap_anisotropic,repeat_enable;
struct Soil{vec4 a;vec4 n;};
Soil blend(Soil s,vec4 a,vec4 n,float w){
 // The higher of two surfaces shows: blades overhang the earth, stones stand out of it.
 float t=clamp((w-.5)*2.6+(a.a-s.a.a)*1.6+.5,0.,1.)*step(.001,w);
 s.a=mix(s.a,a,t);
 s.n=mix(s.n,n,t);
 return s;
}
// Derivatives come in from outside, so that a layer is only read where it lies.
Soil fine(vec2 uv,float layer,vec2 dx,vec2 dy){
 Soil s;
 s.a=textureGrad(fine_alb,vec3(uv,layer),dx,dy);
 s.n=textureGrad(fine_nrm,vec3(uv,layer),dx,dy);
 return s;
}
Soil coarse(vec2 uv,float layer,vec2 dx,vec2 dy){
 Soil s;
 s.a=textureGrad(coarse_alb,vec3(uv,layer),dx,dy);
 s.n=textureGrad(coarse_nrm,vec3(uv,layer),dx,dy);
 return s;
}
Soil mixed(Soil a,Soil b,float t){
 a.a=mix(a.a,b.a,t);
 a.n=mix(a.n,b.n,t);
 return a;
}
vec2 spun(vec2 p,float x,float y){return vec2(p.x*x+p.y*y,p.y*x-p.x*y);}
// w: grass, mud, cobble and the broad light and dark of the land. grove: how deep in the forest.
Soil layered(vec2 x,vec4 w,float grove){
 vec2 dx=dFdx(x),dy=dFdy(x);
 float k=w.a*.4+.3;
 Soil s=mixed(fine(x*.27,0.,dx*.27,dy*.27),fine(spun(x,.8,.6)*.083+.31,0.,spun(dx,.8,.6)*.083,spun(dy,.8,.6)*.083),k);
 float green=w.r*(1.-.7*grove);
 if(green>.001){
  Soil g=mixed(fine(x*.19,1.,dx*.19,dy*.19),fine(spun(x,.6,-.8)*.125+.7,1.,spun(dx,.6,-.8)*.125,spun(dy,.6,-.8)*.125),
   k);
  s=blend(s,g.a,g.n,green);
 }
 float deep=smoothstep(.15,.6,grove);
 if(deep>.001){
  Soil f=coarse(x*.23,0.,dx*.23,dy*.23);
  s=blend(s,f.a,f.n,deep);
 }
 if(w.g>.001){
  Soil m=coarse(x*.19,1.,dx*.19,dy*.19);
  s=blend(s,m.a,m.n,w.g);
 }
 if(w.b>.001){
  Soil c=coarse(x*.55,2.,dx*.55,dy*.55);
  s=blend(s,c.a,c.n,w.b);
 }
 return s;
}
// Tangent normal of a ground layer laid on the terrain's own normal, in world space.
vec3 laid(vec4 n,vec3 up){
 vec3 t=n.xyz*2.-1.;
 return normalize(vec3(t.x*1.2+up.x,up.y*t.z,t.y*1.2+up.z));
}
