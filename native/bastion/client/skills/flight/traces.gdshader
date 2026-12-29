// Rim-bound tongues, spiral star trails and torn black streamers follow three different wind fields.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://skills/flight/veil.gdshaderinc"
uniform vec3 quills[49];
varying vec4 passkey;
varying vec3 pigment;
varying vec3 ink;
void vertex(){
 vec4 m=INSTANCE_CUSTOM;
 float key=COLOR.a;
 float s=sideOf(VERTEX.z);
 float id=floor(VERTEX.z*.5);
 float a=random2(vec2(id,57.16));
 float b=random2(vec2(id,8.41));
 float c=random2(vec2(id,19.79));
 float u=UV.x;
 float w=2.*UV.y-1.;
 float clock=m.x;
 float t=TAU*b+clock*(1.51+c);
 float fold=1.;
 float width=.013;
 vec3 p;
 if(key<2.5){
  float flame=fract(t*.61);
  float angle;
  p=raven(quills[int(id)],m,angle);
  p.x+=.016+u*(.043+.034*sin(t*3.5+u*7.71));
  p.y+=u*(.071+.169*c+impact(m.w)*.143)*(.37+.63*flame);
  p.z+=u*(.059*cos(t+4.11*u)-.071);
  width=.018+.039*b;
  fold=windowed(flame,.28)*smoothstep(.51,.82,m.y);
 }else if(key<4.5){
  float collapse=smoothstep(-1.16,-.013,m.w)*(1.-smoothstep(.0,.93,m.w));
  float arc=fract(t*.176);
  float layer=mod(id,3.);
  float trail=arc*1.19-u*(.11+.213*b);
  float lane=.5+.52*sin(.31*t+TAU*c+trail*4.31);
  vec2 coord;
  p=stardust(vec2(unit(trail),lane),layer,m,coord);
  p.z+=.034+.084*b*sin(trail*7.8+t);
  float twist=collapse*(2.91+3.04*a+u*(.81+.79*b));
  p.xy=turn2(p.xy,twist);
  p*=1.-(.719-.107*c)*collapse;
  p.y+=.395*collapse+.131*sin(PI*collapse);
  p.z-=.23*collapse;
  fold=windowed(arc,.24)*windowed(unit(trail),.134);
  width=(.0012+.0025*a)*(1.+collapse);
 }else{
  float x=.187+.596*a;
  float y=-.133+.104*sin(21.4*a);
  p=vec3(x+.272*u,y-.234*u,-.217*a);
  p.y+=.074*sin(u*8.17+t*1.35)+.34*u*pow(a,3.);
  p.z+=.144*u*sin(u*5.31+t);
  p=sail(p,m,.56,.08);
  fold=1.-smoothstep(-1.07,-.39,m.w)*(1.-smoothstep(.3,.81,m.w));
  width=.018+.014*c;
  if(id<16.&&m.w>.12&&m.w<1.12){
   float draw=smoothstep(.12+.21*a,.94+.16*a,m.w);
   float reach=unit(draw*1.41-.38*u);
   float curl=sin(PI*reach);
   p.x=.026+.118*curl*sin(6.8*reach+TAU*c);
   p.y=mix(-.186+.39*b,.063,reach)+.088*curl*cos(reach*3.7+TAU*b);
   p.z=.69*(1.-reach);
   key=6.;
   fold=windowed(draw,.26);
   width=.004+.005*c;
  }
 }
 p.x*=s;
 vec3 world=(MODEL_MATRIX*vec4(p,1.)).xyz;
 fold*=smoothstep(.013,.219,world.y-terrain_at(world.xz));
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 float scale=length(MODEL_MATRIX[0].xyz);
 float taper=width*pow(unit(sin(PI*u)),.73)*w;
 eye.xy+=scale*taper*vec2(key<2.5?1.:.33,key<2.5?.19:1.);
 POSITION=PROJECTION_MATRIX*eye;
 passkey=vec4(key,a,fold*smoothstep(.52,.95,m.y),t);
 pigment=COLOR.rgb;
 ink=vec3(b,c,impact(m.w));
}
void fragment(){
 float u=UV.x;
 float w=abs(UV.y*2.-1.);
 float n=cloud(vec2(u*3.56-passkey.w*1.75,w+passkey.y*6.2));
 float fade=windowed(u,.16)*passkey.z;
 vec3 paint;
 if(passkey.x<2.5){
  fade*=smoothstep(.019,.59,n-.32*w-.22*u+.136);
  paint=mix(vec3(.27,.008,.68),vec3(1.48,.376,4.71),unit(n+.26-w))*(1.44-u+.71*ink.z);
 }else if(passkey.x<4.5){
  fade*=(1.-w)*(.96-.86*u);
  paint=mix(vec3(.26,1.37,2.88),vec3(2.26,.48,1.87),ink.y);
 }else if(passkey.x>5.5){
  fade*=(1.-w)*(1.-u*.81);
  paint=vec3(2.17,.023,.061)*(.42+n);
 }else{
  fade*=.35*smoothstep(.14,.66,n-.26*w+.14*(1.-u));
  paint=vec3(.012,.003,.021)+vec3(.18,.003,.017)*smoothstep(.8,.97,w);
 }
 ALBEDO=paint*pigment;
 ALPHA=fade;
}
