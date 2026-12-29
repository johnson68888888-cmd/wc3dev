// Two forewings and two hindwings fold around a physical hinge. Each insect has its own bank and phase.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/run.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec3 pattern;
varying float energy;
varying float shade;
varying float flash;
varying float core;
vec2 outline(float w,float h,bool hind){
 vec2 v;
 if(hind){
  float roundness=sqrt(unit(1.-square(w*2.-1.)));
  v=vec2(.031+.736*w,.043-h*roundness*.753-.093*w);
  v.x-=.093*h*(1.-w);
  v.y+=.036*h*sin(w*18.9);
 }else{
  float shell=sqrt(unit(1.-square(w*2.-1.)));
  float root=mix(-.093,.416,w*w*w);
  float ridge=root+.097+.694*shell*(.686+.719*w);
  v=vec2(w,mix(root,ridge,h));
  v.x+=.16*h*w-.128*(1.-h)*pow(w,2.);
  v.y-=.147*h*smoothstep(.81,1.,w);
 }
 return v;
}
vec3 hinge(vec2 v,float part,vec2 uv,float flap,float t,float seed,float roll,float yaw){
 float w=uv.x;
 float h=uv.y;
 bool hind=part>1.5;
 float side=mod(part,2.)<1.?1.:-1.;
 float drive=flap+(hind?.22:.0)*sin(t*44.+seed)+.17*w;
 vec3 wing=vec3(side*v.x*cos(drive),v.y,v.x*sin(drive));
 if(part>3.5){
  float thorax=.027+.032*exp(-square((w-.68)*5.));
  wing=vec3((2.*h-1.)*thorax*windowed(w,.11),-.49+.811*w,.027);
  if(part>4.5){
   float end=abs(w*2.-1.);
   float x=sign(w-.5)*(.011+end*(.13+.14*end));
   wing=vec3(x+.012*(2.*h-1.),.288+.383*end,.079*end);
  }
 }
 wing.xy=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)))*wing.xy;
 wing.xz=mat2(vec2(cos(yaw),sin(yaw)),vec2(-sin(yaw),cos(yaw)))*wing.xz;
 return wing;
}
void vertex(){
 bool aura=INSTANCE_CUSTOM.x>.5;
 float n=aura?VERTEX.z:floor(VERTEX.z/6.);
 float part=mod(VERTEX.z,6.);
 core=part;
 bool hind=part>1.5;
 float t=INSTANCE_CUSTOM.y;
 float seed=n+INSTANCE_CUSTOM.z*.91;
 float a=random2(vec2(seed,5.12));
 float b=random2(vec2(seed,.44));
 float c=random2(vec2(seed,.13));
 float d=random2(vec2(seed,.71));
 float e=random2(vec2(seed,21.36));
 float life=.644+.273*e;
 float group=random2(vec2(floor(n/3.),INSTANCE_CUSTOM.z*.13));
 float u=fract(t/life+group+.211*(a-.61));
 float age=u*life;
 float then=t-age;
 float flutter=sin((6.23+3.1*b)*TAU*t+seed*12.3);
 float flap=.23+.879*flutter;
 float yaw=1.094*sin(seed+2.16*t);
 float roll=seed*2.4+1.43*sin(t*2.66+seed)+flutter*.12;
 float distance_to_eye=length(MODELVIEW_MATRIX[3].xyz);
 float size=(.068+.11*d*d)*(1.+.56*smoothstep(14.,49.,distance_to_eye));
 vec3 p=position_at(then,INSTANCE_CUSTOM.w,MODEL_MATRIX);
 float w=UV.x;
 float h=UV.y;
 vec2 v=outline(w,h,hind);
 vec3 wing=hinge(v,part,UV,flap,t,seed,roll,yaw);
 p.x+=u*(.11+.67*b)+.314*sin(seed+u*4.2);
 p.x-=u*(.69+.61*c)*(1.-smoothstep(.21,.996,t));
 p.y+=.377+(1.517*e+.04)*smoothstep(.0,.77,u)+.236*sin(n*4.7+t*5.3)+.58*c+.287*u;
 p.z+=(c-.5)*(1.12+1.04*u)+.31*cos(u*5.+seed);
 p.y=max(.09,p.y);
 if(aura){
  vec4 view=MODELVIEW_MATRIX*vec4(p,1.);
  view.xy+=VERTEX.xy*length(MODEL_MATRIX[0].xyz)*size*4.56;
  POSITION=PROJECTION_MATRIX*view;
 }else{
  VERTEX=p+wing*size;
  POSITION=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 }
 dye=COLOR.rgb;
 fx=INSTANCE_CUSTOM;
 energy=active_at(then)*windowed(u,.17);
 float behind=(sprint(t)*INSTANCE_CUSTOM.w-p.x);
 energy*=smoothstep(.18,.76,behind);
 flash=unit(.29+.31*b+.23*cos(flap+roll+seed)+.21*flutter);
 pattern=vec3(v,hind?1.:.0);
 shade=(.581+.391*b+.106*flutter)*(.69+.41*smoothstep(.631,1.896,behind));
}
void fragment(){
 float s=UV.x;
 float y=UV.y;
 float hind=pattern.z;
 float border=min(min(y,1.-y),1.-s);
 float rim=smoothstep(.059,.248,border);
 float dir=atan(pattern.y,pattern.x+.017);
 float quill=abs(sin(9.31*dir+2.61*s+hind));
 float veins=smoothstep(.033,.227,quill);
 float n=cloud(pattern.xy*14.31);
 float dotline=pow(unit(1.-abs(s-.801)*9.4),1.61)*pow(unit(sin(y*27.)),6.);
 float glint=.73+dotline*.827+.29*n;
 vec3 scale=mix(vec3(.014,.221,1.236),vec3(.071,1.87,2.416),flash);
 vec3 light=mix(vec3(.007,.012,.277),scale,.94*rim*smoothstep(.061,.387,s));
 light*=mix(.277,1.,veins)*glint;
 light+=vec3(.349,.89,1.41)*dotline;
 light+=vec3(.173,.257,.682)*pow(unit(1.-abs(s-.81+.434*flash)*7.6),2.)*rim*veins;
 vec3 col=mix(vec3(.003,.016,.179),light,.08+.92*rim);
 if(s<.078)col*=.18;
 col+=vec3(.03,.341,.718)*rim*pow(unit(1.-abs(s-.51)),8.)*n;
 if(core>3.5)col=mix(vec3(.001,.003,.026),vec3(.027,.13,.287),.16+.61*y);
 ALBEDO=col*dye*shade;
 ALPHA=energy*smoothstep(.0,.023,border);
 if(fx.x>.5){
  ALBEDO=dye*vec3(.0,.177,.868);
  ALPHA=energy*.107*exp(-4.93*length(UV*2.-1.))*shade;
 }
}
