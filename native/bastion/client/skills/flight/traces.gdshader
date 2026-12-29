// Rim-bound tongues, spiral star trails and torn black streamers follow three different wind fields.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://skills/flight/veil.gdshaderinc"
#include "res://skills/flight/mantle.gdshaderinc"
#include "res://skills/flight/raven.gdshaderinc"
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
 vec2 axis=vec2(key<2.5?1.:.33,key<2.5?.19:1.);
 vec3 p;
 if(key<2.5){
  float flame=fract(t*.52+.051*s);
  p=clearance(fire_tip(id,s,m),MODEL_MATRIX);
  p.x*=s;
  float heat=.479+.471*pow(a,1.3)+.31*impact(m.w);
  float lift=u*smoothstep(.0,.78,flame);
  float wind=sin(3.27*u+t*2.41+c*5.);
  p.x+=lift*(.039+.117*c)+u*(.027*sin(5.1*u-t*2.18)+.023*wind);
  p.y+=u*(.113+.195*c+.139*impact(m.w))*(.263+.81*flame)*heat;
  p.z+=u*(.063*cos(t+4.11*u)-.056+.071*wind+.186*min(m.z,.0));
  width=(.02+.033*b)*(.68+.66*heat);
  fold=windowed(flame,.24)*smoothstep(.45,.88,m.y);
 }else if(key<4.5){
  float collapse=smoothstep(-1.16,-.013,m.w)*(1.-smoothstep(.0,.93,m.w));
  float arc=fract(t*.176);
  float layer=mod(id,12.);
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
  float edge=step(.912,b);
  float layer=step(.64,c)*(1.-edge);
  float x=.109+.748*fract(.6931*id+.13);
  x=mix(x,.684+.244*x,edge);
  vec3 paper;
  p=mantle(vec2(x,.121+.831*edge),layer,m,paper);
  float sweep=.116+.309*pow(x,.77)+.117*a;
  float tilt=mix(.176+.849*x,1.078,edge);
  float reach=mix(.132+.333*b,.124+.113*a,edge);
  float arc=sin(PI*u);
  float wind=sin(u*4.41+clock*2.19-4.34*x+TAU*a);
  float yaw=.048*sin(14.31*u-3.58*clock+TAU*c);
  p.x+=sweep*u*tilt+(.016*wind+yaw*.42)*arc;
  p.y+=reach*u*mix(-.731+.921*x*x,.779,edge)-.126*arc;
  p.y+=u*(.039*wind+.079*cos(4.87*u+1.91*clock-2.81*x)+yaw*.31);
  p.z+=u*(.131*wind-.163-.153*c)-.087*arc;
  p=clearance(p*vec3(s,1.,1.),MODEL_MATRIX)*vec3(s,1.,1.);
  fold=1.-smoothstep(-1.13,-.48,m.w)*(1.-smoothstep(.26,.88,m.w));
  width=(.013+.045*c*c)*(1.-.76*edge)*(.62+.73*(1.-u));
  axis=vec2(s*(.443-.67*edge),1.);
  if(id<16.&&m.w>.12&&m.w<1.12){
   float draw=smoothstep(.12+.21*a,.94+.16*a,m.w);
   reach=unit(draw*1.41-.38*u);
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
 eye.xy+=scale*taper*axis;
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
  float ridge=cloud(vec2(7.18*u-passkey.w*2.79+ink.x,w*2.17+ink.y));
  float mixin=n*.671+ridge*.329;
  float soot=smoothstep(.38,.981,u+.241*w-.26*n);
  float core=unit(mixin+.387-.741*w-.41*u);
  fade*=smoothstep(.031,.629,mixin-.38*w-.351*u+.167);
  paint=mix(vec3(.133,.004,.392),vec3(1.36,.191,3.87),core);
  paint+=vec3(.53,.62,1.28)*pow(core,4.);
  paint=mix(paint,vec3(.039,.014,.067),soot)*(.84+.47*n+.753*ink.z);
 }else if(passkey.x<4.5){
  fade*=(1.-w)*(.96-.86*u);
  paint=mix(vec3(.26,1.37,2.88),vec3(2.26,.48,1.87),ink.y);
 }else if(passkey.x>5.5){
  fade*=(1.-w)*(1.-u*.81);
  paint=vec3(2.17,.023,.061)*(.42+n);
 }else{
  float cut=surf(vec2(u*12.49-.87*passkey.w,w*1.87+ink.x*7.11));
  float ridge=.791+.173*(n-.61)+.391*(cut-.477)-w;
  fade*=smoothstep(-.13,.176,ridge)*(.47+.53*n);
  paint=vec3(.004,.001,.014)+vec3(.027,.017,.051)*cut*cut;
  paint+=vec3(.394,.001,.021)*exp(-abs(ridge-.037)*18.)*(.37+.86*n);
 }
 ALBEDO=paint*pigment;
 ALPHA=fade;
}
