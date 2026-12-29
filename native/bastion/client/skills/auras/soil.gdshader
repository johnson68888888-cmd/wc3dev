// Each footprint has a fixed world origin. Only heat, melt and illumination vary over its lifetime.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec2 local;
varying vec2 soil;
varying flat vec4 fx;
varying flat vec3 dye;

void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 local=VERTEX.xz;
 soil=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(soil)+.028-MODEL_MATRIX[3].y;
}

float glow(float d,float width){
 float px=max(.0001,fwidth(d));
 return smoothstep(-px,px,width-abs(d))*.79+exp(-abs(d)*41.)*.28;
}

float branch(vec2 p){
 float a=atan(p.y,p.x+.00001)+.29;
 float d=length(p);
 float facing=mod(a+PI/6.,PI/3.)-PI/6.;
 vec2 arm=d*vec2(cos(facing),abs(sin(facing)));
 float trunk=glow(arm.y,.006)*(1.-smoothstep(.68,.86,arm.x));
 vec2 twig=arm;
 twig.x-=.54*twig.y;
 float fork=abs(fract(twig.x*7.16)-.5)*.14;
 float reach=.054+.114*square(sin(twig.x*13.67))+.053*twig.x;
 float veins=glow(fork,.003)*(1.-smoothstep(.56,.86,arm.x+arm.y*.71));
 float little=glow(abs(fract((twig.x+twig.y)*14.)-.5)*.071,.0012);
 float scale=1.-smoothstep(reach*.53,reach,arm.y);
 return trunk+veins*1.1*scale+little*scale*smoothstep(.02,.146,arm.y)*.43;
}

vec3 dawn(float r,float a,float t,float n){
 float long_ray=.71+.14*cos(a*4.)+.062*sin(a*11.);
 float spokes=fract((a+.146)*12./TAU)-.5;
 float blade=glow(spokes*r*.52,.003+.028*(1.-r))*(1.-smoothstep(long_ray-.23,long_ray,r));
 float beam=glow(abs(spokes)*r*.52-.095*(1.-r),.003);
 float shade=pow(unit(.58+.44*sin(3.*a-t*1.37)),3.);
 float flash=glow(r-.69-.094*cos(a*12.)-.032*cos(a*24.),.004);
 float dust=smoothstep(.43,.57,n);
 vec3 gold=vec3(1.18,.413,.037);
 vec3 sun=vec3(2.98,1.66,.48);
 float crown=(beam+flash)*smoothstep(.39,.52,r)*dust;
 return sun*(blade*.34+shade*crown)*(.34+.66*dust)+gold*(.046+.24*dust+.217*crown);
}

vec3 earth(float r,float a,float n,vec2 p){
 float wet=surf(p*4.2+2.*n);
 float sap=glow(n+.24*wet-.593,.008);
 float veins=glow(wet-.55,.009)*smoothstep(.49,.61,n);
 float tip=abs(sin(3.*a+1.3*r));
 float leaf=glow(r-.56-.22*tip+n*.077,.004)*smoothstep(.4,.5,n);
 return vec3(.047,.23,.104)*wet+vec3(.16,1.07,.49)*(.14*sap+.76*veins+leaf*.49)
  +vec3(.73,.94,.18)*smoothstep(.67,.81,n);
}

vec3 embers(float r,float n,vec2 p,float heat){
 float crust=surf(p*2.43+n*.74);
 float hot=glow(crust-.49,.009)+.37*glow(surf(p*5.16+1.23*n)-.51,.006);
 float q=(.56*hot+.271+.18*n)*(.53+.64*heat);
 float flow=pow(unit(1.-abs(crust-.53)*8.),2.);
 return coals(q+.16*flow)*(.41+.44*heat)*smoothstep(.06,.33,r);
}

vec3 dusk(float r,float a,float n,vec2 p,float t,bool blood){
 float curl=sin(a*5.+n*3.4+4.*r);
 float channel=glow(curl*.094,.008);
 float dark=surf(p*5.7+n);
 float edge=glow(n+.13*dark-.595,.009);
 if(blood){
  float flow=unit(.36+.56*sin(t*5.4+r*13.));
  float glint=smoothstep(.61,.73,dark)*(.34+flow);
  float puddle=smoothstep(.391,.56,n-.04*dark);
  float artery=smoothstep(.39,.68,dark)*channel;
  vec3 surface=vec3(.27,.001,.012)*(.12+n+channel)*puddle;
  return surface+vec3(1.09,.019,.063)*(.56*artery*flow+edge*.34+glint*.71);
 }
 float wisps=field(vec3(p*2.13,n+.41*t));
 float f=pow(unit(.34+wisps*.84),3.);
 return vec3(.34,.059,.94)*(f*.46+channel*.29)+vec3(.58,.283,1.37)*(f*edge*.82);
}

void fragment(){
 vec2 p=local;
 float d=length(p);
 if(d>=1.)discard;
 float t=fx.y;
 float age=fx.z;
 float n=surf(soil*1.74);
 float grit=cloud(soil*16.3);
 float a=atan(p.y,p.x+.00001);
 float r=d+(n-.48)*.26;
 float reach=.49+.54*smoothstep(.0,.29,age)-.27*smoothstep(.58,1.,age);
 float w=1.-smoothstep(reach-.34,reach,r);
 float mask=w*(.67+.38*grit);
 float shade=.162;
 vec3 light;
 int kind=int(fx.x+.5);
 if(kind==0){
  light=dawn(d,a,t,n);
 }else if(kind==1){
  light=earth(r,a,n,soil);
  shade=.22;
 }else if(kind==2){
  float flakes=branch(p+.021*(n-.5));
  float hoar=glow(n+.124*grit-.58,.009);
  light=vec3(.116,.32,.71)*(.132+grit*.45+hoar*.37)+vec3(.55,1.46,1.89)*flakes*(.28+.57*grit);
  shade=.28;
 }else if(kind==3){
  light=embers(r,n,soil,1.-age);
  shade=.58;
 }else if(kind==4){
  float vein=glow(n+.16*cloud(soil*4.7)-.56,.008)*smoothstep(.42,.62,grit);
  float charge=.5+.5*sin(3.*a-t*4.14+d*7.);
  float striation=glow(n+grit*.044-.591,.008);
  light=vec3(.049,.043,.39)*(.09+n)+vec3(.281,.487,2.29)*(vein+.17*striation)*(.31+1.71*charge);
 }else if(kind==5){
  float eddy=sin(a*4.+r*7.6+n*3.87);
  float dust=glow(eddy*.084,.004)*smoothstep(.25,.63,grit);
  float swirl=pow(unit(.5+.5*sin(3.*a+6.*d-1.7*t)),2.);
  light=vec3(.153,.574,.48)*(.067+n*.12+dust+swirl*.2*smoothstep(.116,.75,r));
  shade=.069;
 }else{
  light=dusk(r,a,n,soil,t,kind==6);
  shade=kind==6?.413:.47;
 }
 float heart=.34+.66*smoothstep(.077,.35,d);
 // A single composite replaces multiple overlaid patches when the bearer stands still.
 if(fx.w>1.)mask=(1.-pow(unit(1.-mask*shade),fx.w))/shade;
 else mask*=fx.w;
 ALBEDO=light*dye*mask*heart*.51;
 ALPHA=mask*shade;
}
