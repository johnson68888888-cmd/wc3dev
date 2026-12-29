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
 float kink=surf(soil*.817);
 float facing=mod(a+PI/6.+.127*(kink-.5),PI/3.)-PI/6.;
 float reach_by=.567+.347*cloud(soil*2.73);
 vec2 arm=d*vec2(cos(facing),abs(sin(facing)));
 float trunk=glow(arm.y,.006)*(1.-smoothstep(reach_by-.17,reach_by,arm.x));
 vec2 twig=arm;
 twig.x-=.54*twig.y+.049*cloud(soil*3.93);
 float fork=abs(fract(twig.x*7.16)-.5)*.14;
 float reach=.054+.114*square(sin(twig.x*13.67))+.053*twig.x;
 float veins=glow(fork,.003)*(1.-smoothstep(.56,.86,arm.x+arm.y*.71));
 float little=glow(abs(fract((twig.x+twig.y)*14.)-.5)*.071,.0012);
 float scale=1.-smoothstep(reach*.53,reach,arm.y);
 return .476*trunk+veins*scale+little*scale*smoothstep(.02,.146,arm.y)*.573;
}

vec3 dawn(float r,float a,float t,float n){
 float fault=surf(soil*3.141+vec2(.15,n));
 float ray=sin(a*3.+.276+.52*(n-.5));
 float broken=glow(n+.186*fault-.613,.009);
 float streak=glow(fault-.571,.013)*smoothstep(.39,.69,n);
 float caustic=pow(unit(1.-abs(ray)),7.)*(1.-smoothstep(.28,.92,r));
 float flicker=unit(.43+.44*sin(a*4.+t*2.91+.481*ray));
 float lobe=smoothstep(.13,.637,r)*pow(flicker,2.1);
 vec3 gold=vec3(1.22,.427,.053);
 vec3 light=vec3(2.17,1.23,.39);
 float hot=broken*(.12+.52*lobe)+streak*(.193+.374*flicker);
 return light*(hot+caustic*(.17+.61*fault))+gold*(.021+.104*fault+.297*lobe*n);
}

vec3 earth(float r,float a,float n,vec2 p){
 float wet=surf(p*4.2+2.*n);
 float sap=glow(n+.24*wet-.593,.008);
 float veins=glow(wet-.55,.009)*smoothstep(.49,.61,n);
 float tip=abs(sin(3.*a+1.3*r));
 float leaf=glow(r-.56-.22*tip+n*.077,.004)*smoothstep(.4,.5,n);
 return vec3(.043,.174,.084)*wet+vec3(.134,.97,.371)*(.13*sap+.67*veins+leaf*.319)
  +vec3(.73,.94,.18)*smoothstep(.67,.81,n);
}

vec3 embers(float r,float n,vec2 p,float heat){
 float crust=surf(p*2.43+n*.74);
 float hot=glow(crust-.49,.009)+.37*glow(surf(p*5.16+1.23*n)-.51,.006);
 float layer=cloud(p*.963);
 float q=(.67*hot+.128+.141*n)*(.23+.854*heat);
 float flow=pow(unit(1.-abs(crust-.49)*8.),2.);
 float seam=unit(q+.331*flow*smoothstep(.24,.746,layer));
 return coals(seam)*(.291+.62*heat)*smoothstep(.031,.197,r);
}

vec3 dusk(float r,float a,float n,vec2 p,float t,bool blood){
 float curl=sin(a*5.+n*3.4+4.*r);
 float channel=glow(curl*.094,.008);
 float dark=surf(p*5.7+n);
 float edge=glow(n+.13*dark-.595,.009);
 if(blood){
  float flow=unit(.38+.493*sin(t*4.83+r*12.34+n*4.1));
  float thin=n+.161*dark-.511;
  float puddle=smoothstep(-.017,.084,thin);
  float artery=smoothstep(.31,.68,dark)*channel;
  float wave=cloud(p*2.017+vec2(n,flow*.31));
  float velvet=pow(unit(.61*wave+.49*dark),2.87);
  float crest=pow(unit(1.-abs(thin-.033)*17.),6.);
  float light=smoothstep(.527,.749,wave+dark*.13)*velvet;
  vec3 plasma=mix(vec3(.043,.001,.009),vec3(.437,.002,.013),flow*velvet+.19*channel);
  vec3 sheen=vec3(.231,.227,.256)*light+vec3(.57,.283,.219)*crest*wave;
  return (plasma+sheen)*puddle+vec3(.943,.017,.046)*(.689*artery*flow+edge*.18);
 }
 float wisps=field(vec3(p*2.13,n+.41*t));
 float f=pow(unit(.34+wisps*.84),3.);
 return vec3(.198,.041,.583)*(f*.261+channel*.149)+vec3(.473,.19,1.21)*(f*edge*.67);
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
 float r=d+(n-.48)*.357+.196*(cloud(soil*.893)-.49);
 float reach=.49+.54*smoothstep(.0,.29,age)-.27*smoothstep(.58,1.,age);
 float w=1.-smoothstep(reach-.34,reach,r);
 float mask=w*(.63+.54*grit)*(1.-smoothstep(.883,.998,d));
 float shade=.162;
 vec3 light;
 int kind=int(fx.x+.5);
 if(kind==0){
  light=dawn(d,a,t,n);
  shade=.12;
 }else if(kind==1){
  light=earth(r,a,n,soil);
  shade=.22;
 }else if(kind==2){
  float flakes=branch(p+.057*(n-.5)+.036*(grit-.47));
  float hoar=glow(n+.124*grit-.58,.009);
  light=vec3(.116,.32,.71)*(.09+grit*.37+hoar*.37)+vec3(.55,1.46,1.89)*flakes*(.28+.57*grit);
  shade=.28;
 }else if(kind==3){
  light=embers(r,n,soil,1.-age);
  shade=.77;
 }else if(kind==4){
  float vein=glow(n+.16*cloud(soil*4.7)-.56,.008)*smoothstep(.42,.62,grit);
  float charge=.5+.5*sin(3.*a-t*4.14+d*7.);
  float striation=glow(n+grit*.044-.591,.008);
  light=vec3(.031,.049,.234)*(.09+n)+vec3(.239,.417,1.96)*(vein+.17*striation)*(.21+1.62*charge);
 }else if(kind==5){
  float eddy=sin(a*4.+r*7.6+n*3.87);
  float dust=glow(eddy*.084,.004)*smoothstep(.25,.63,grit);
  float swirl=pow(unit(.5+.5*sin(3.*a+6.*d-1.7*t)),2.);
  light=vec3(.153,.574,.48)*(.017+n*.069+dust*.52+swirl*.137*smoothstep(.116,.75,r));
  shade=.069;
 }else{
  light=dusk(r,a,n,soil,t,kind==6);
  shade=kind==6?.749:.62;
  if(kind==6)mask*=smoothstep(.297,.5,n+.127*grit);
 }
 float heart=.34+.66*smoothstep(.077,.35,d);
 // A single composite replaces multiple overlaid patches when the bearer stands still.
 if(fx.w>1.)mask=(1.-pow(unit(1.-mask*shade),fx.w))/shade;
 else mask*=fx.w;
 ALBEDO=light*dye*mask*heart*.51;
 ALPHA=mask*shade;
}
