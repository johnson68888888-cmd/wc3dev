// Satin-finished brass with worn high points, a dark foot and a narrow highlight along the polished edge.
#include "res://skills/fibre.gdshaderinc"
varying vec4 escapement;
varying vec3 point;
varying vec3 stain;
varying flat float finish;
varying vec3 key_light;
#ifndef LOOSE
void vertex(){
 escapement=INSTANCE_CUSTOM;
 point=VERTEX;
 stain=COLOR.rgb;
 finish=UV.x;
 key_light=normalize(mat3(VIEW_MATRIX)*vec3(-.478,.714,.421));
}
#endif
float emerge(){
 float q=unit(escapement.y);
 float fleck=cloud(point.xy*5.7);
 float radial=length(point.xy);
 float across=.521+point.x*.208+point.y*.07+.131*fleck-.143*radial;
 if(across>q)discard;
 return 1.-smoothstep(.0,.097,q-across);
}
float window_light(float x,float y){
 float sky=exp(-abs(x-.26*y-.37)*8.17);
 float frame=exp(-abs(y-.47-.27*x)*21.21);
 return .781*sky+.57*frame+.36*exp(-abs(x+.343*y+.66)*19.);
}
vec3 time_metal(vec3 n,vec3 v,float reveal){
 vec2 xy=point.xy;
 float t=escapement.x;
 vec3 ray=reflect(-v,n);
 float rim=pow(unit(1.-abs(dot(n,v))),2.3);
 float slope=dot(n,v);
 float a=atan(xy.x,xy.y+.00001);
 float twist=a+.136*sin(23.4*length(xy));
 float polar=.5+.5*cos(5.*twist+.546*sin(t*6.5)+2.4*ray.x);
 float lit=.42+.58*dot(n,key_light);
 float beam=window_light(ray.x+.16*sin(t*3.7),ray.y);
 float glint=window_light(xy.x-.42*cos(t*4.1),xy.y);
 float iron=cloud(vec2(xy.x,xy.y+.364*point.z)*21.3);
 float radius=length(xy)+.00001;
 float fall=.58+.37*dot(xy/radius,vec2(-.719,.68));
 float brush=cloud(vec2(radius*238.,xy.y*3.71));
 float flash=.14*escapement.z+.59*reveal;
 float striae=.76+.159*brush+.117*iron;
 float l=-.092+.41*lit+.211*fall+.083*iron+.093*brush+.38*beam+.328*glint+.071*rim+.306*polar;
 float grade=smoothstep(.421,1.124,l);
 float gloss=unit(.06+.713*grade+.323*glint);
 vec3 gold=mix(vec3(.086,.021,.006),vec3(1.74,.766,.137),grade);
 gold=mix(gold,vec3(3.15,2.296,.827),smoothstep(.648,.988,gloss));
 float scratch=cloud(vec2(xy.x*127.,xy.y*17.17+point.z));
 vec3 metal=gold*striae;
 if(finish<1.5)metal*=.76+.54*scratch;
 else if(finish<2.5){
  float facet=smoothstep(.361,.97,slope);
  float streak=.47+.53*sin(38.*xy.y+xy.x*7.3+.893*ray.y+2.43*t);
  vec3 sheen=vec3(1.941,1.054,.261)*(.167+.66*streak+.236*scratch);
  metal=mix(metal*.63+sheen*.56,metal*.72+sheen*.33,facet)+vec3(.174,.064,.017);
 }else if(finish<3.5)metal=gold*vec3(.461,.301,.211)*(.447+.756*iron);
 else if(finish<4.5)metal=vec3(.008,.016,.031)*(.35+lit*.321+1.891*beam);
 else if(finish<5.5)metal=vec3(.083,1.573,2.742)*(.59+.68*lit+.51*glint);
 else if(finish<6.5){
  float gleam=pow(unit(dot(normalize(key_light+v),n)),33.);
  float geo=abs(sin(11.96*ray.y+8.92*ray.x+3.7*xy.x));
  metal=vec3(.122,.002,.009)+vec3(1.64,.021,.052)*(.79*geo+.211)*(.13+lit*lit+.82*beam);
  metal+=vec3(3.1,2.711,2.17)*gleam+vec3(1.,.326,.267)*pow(beam,7.);
 }
 else if(finish<7.5)metal=vec3(.42,.596,.731)*(1.021+lit+.97*beam);
 return metal*(1.+flash)+vec3(.329,.889,1.369)*reveal;
}
