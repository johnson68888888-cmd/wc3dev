// Midnight enamel on the dial, with engine turning under the glaze and a shadow cast by each passing hand.
shader_type spatial;
render_mode cull_disabled,unshaded;
#include "res://skills/enamel.gdshaderinc"
float shade(float a,float size,float radius){
 vec2 dir=vec2(-sin(a),cos(a));
 float s=abs(dot(point.xy+vec2(-.013,.029),vec2(dir.y,-dir.x)));
 return exp(-s*38.)*smoothstep(.0,.07,dot(dir,point.xy))*(1.-smoothstep(size-.11,size,radius));
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 n*=sign(dot(n,VIEW));
 float reveal=emerge();
 float r=length(point.xy);
 vec3 body=time_metal(n,VIEW,reveal);
 float a=atan(point.x,point.y+.00001);
 if(finish>7.5){
  float swirl=sin(73.*a+4.52*sin(38.71*r));
  float lines=sin(211.*r+1.63*sin(a*38.));
  float brass=exp(-abs(r-.503)*271.)+exp(-abs(r-.807)*312.);
  float spot=pow(unit(.561+.437*cos(a+.913+escapement.x*.39)),1.76);
  float flair=.5+.47*sin(a*17.+cos(r*54.));
  float scratch=cloud(vec2(46.*a,10.*r));
  float gloss=.12+.62*spot+.081*flair+.033*lines+.113*swirl+.114*scratch;
  float lip=.39+.61*smoothstep(.491,.541,r)*(1.-smoothstep(.887,.93,r));
  vec3 ink=mix(vec3(.001,.003,.011),vec3(.008,.066,.153),gloss*lip);
  float dust=pow(cloud(point.xy*43.71),15.);
  float under=abs(sin(6.*a));
  ink*=.93-.31*(1.-smoothstep(.19,.847,under));
  float edge=(1.-smoothstep(.0,.19,under))*(smoothstep(.74,.861,r)+1.-smoothstep(.52,.629,r));
  ink+=vec3(.193,.107,.02)*edge;
  float shadow=1.-.61*smoothstep(.826,.926,r+.031*cos(a+.697));
  body=ink*shadow+vec3(.19,.156,.043)*brass+vec3(.17,.48,.98)*(dust+.847*reveal);
 }else if(finish>3.5&&finish<4.5&&r<.43){
  float rays=cos(a*117.17+cos(r*71.21)*7.);
  vec3 steel=vec3(.121,.091,.043)*(.43+.391*rays);
  float band=exp(-abs(r-.381)*241.)+exp(-abs(r-.399)*271.);
  body+=steel*(.48+1.32*band)+vec3(.628,.291,.076)*band*.48;
 }else if(finish<1.5&&point.z>.081){
  float knurl=sin(193.*a+627.*r);
  body*=.81+.196*knurl;
 }
 if(r>.976&&point.z>.08&&point.z<.149){
  float polish=sin(a*180.);
  body+=vec3(.74,.281,.043)*pow(unit(.5+.5*polish),2.1)*(.61+.37*sin(a*7.));
 }
 float turn=escapement.w;
 float drop=shade(1.042+turn/12.,.576,r)+shade(-.948+turn,.791,r);
 ALBEDO=stain*body*(1.-.591*unit(drop))*(.51+.49*smoothstep(-.081,.041,point.z));
}
