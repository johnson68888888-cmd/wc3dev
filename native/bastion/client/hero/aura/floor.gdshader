// The sign that burns under a hero whose aura runs: a pool of darkness with a torn bright rim and his own drawing in it.
// It goes with him, but its grain and its cracks lie in the world, so the ground itself seems to answer.
// Kinds: 0 the watcher's sun over the night, 1 the smith's fortress of molten plates, 2 the fury's racing cuts,
// 3 the pact's seal of blood. fx: kind, strength, speed over the ground, how long he has stood still 0..1.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float clock;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
varying flat float size;
varying vec2 lean;
void vertex(){
 fx=INSTANCE_CUSTOM;
 pos=VERTEX.xz;
 size=length(MODEL_MATRIX[0].xyz);
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 vec3 v=normalize(vec3(at.x,MODEL_MATRIX[3].y,at.y)-CAMERA_POSITION_WORLD);
 lean=v.xz/max(-v.y,.3);
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.045-MODEL_MATRIX[3].y;
}
// How near the border between two broken plates is.
float seams(vec2 p){
 vec2 base=floor(p),f=fract(p),near=vec2(0.),lead=vec2(0.);
 float best=9.,edge=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 g=vec2(float(i),float(j));
  vec2 o=g+vec2(random2(base+g),random2(base+g+37.))-f;
  float d=dot(o,o);
  if(d<best){best=d;near=g;lead=o;}
 }
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  vec2 g=near+vec2(float(i),float(j));
  vec2 o=g+vec2(random2(base+g),random2(base+g+37.))-f;
  if(dot(o-lead,o-lead)>.0001)edge=min(edge,dot(.5*(lead+o),normalize(o-lead)));
 }
 return edge;
}
// A drawn line: solid `w` wide, never thinner than a pixel, with a soft burn beside it.
float ink(float d,float w,float px){
 d=abs(d);
 return (1.-smoothstep(w,w+px,d))*min(1.,w/px*2.)+.3*exp(-d/(w*3.+.008));
}
// Letters standing in a ring at `at_r`, `h` half high.
float letters(float a,float r,float at_r,float h,float many,float turn_,float seed){
 float y=(r-at_r)/h;
 if(abs(y)>1.3)return 0.;
 float turn=fract(a/TAU+.5+turn_)*many;
 float s=rune(vec2((fract(turn)-.5)*TAU*at_r/many/h,y),mod(floor(turn),many)+seed,1.);
 return 1.-smoothstep(.07,.17,s)+.35*exp(-s*5.)*(1.-smoothstep(1.,1.3,abs(y)));
}
// A cut that races round: bright at its head, thin and torn at its tail. It wanders outwards behind the head.
float cut(float a,float r,float at_r,float arms,float spin,float seed,float w){
 float turn=a/TAU*arms+spin+seed;
 float back=1.-fract(turn);
 float id=mod(floor(turn),arms);
 float mid=at_r+.05*back+.03*sin(id*2.4+seed*9.);
 // A crescent: a hard outer edge, the inside worn away in long hairs.
 float body=pow(max(1.-back*1.25,0.),1.2);
 float wide=w*3.1*body*smoothstep(0.,.2,back);
 float in_=(mid+wide*.5-r)/max(wide,.001);
 if(in_<0.||in_>1.)return 0.;
 float hair=cloud(vec2(back*4.+id*3.7,in_*13.+seed*50.));
 float edge=1.-smoothstep(.03,.24,in_);
 return clamp(edge+(1.-in_)*smoothstep(.22+.3*in_,.55+.2*in_,hair)*1.2,0.,1.3)*smoothstep(0.,.25,body);
}
void fragment(){
 float n=surf(at*1.1+clock*.05),fine=surf(at*3.3-clock*.13);
 float r=length(pos),a=atan(pos.x,pos.y);
 float px=max(length(vec2(dFdx(r),dFdy(r))),.0015);
 float still_=fx.w,awake=unit((fx.x-3.)/.45);
 // The rim is torn by the grain of the ground and burns in patches that wander.
 float ragged=r+(n-.5)*.16+(fine-.5)*.07;
 float patchy=smoothstep(.3,.62,surf(at*.9+vec2(clock*.09,7.)));
 float d=ragged-.86;
 float rim=(exp(-abs(d)*mix(58.,95.,1.-step(.5,fx.x)))+.42*exp(-abs(d)*13.)*step(d,0.)+.14*exp(-abs(d)*24.))*(.45+.75*patchy);
 float inside=1.-smoothstep(.8,.9,ragged);
 float pool=inside*(.5+.24*r)+.35*exp(-max(d,0.)*16.)*(1.-inside);
 float beat=fract(clock*.62);
 float wave=exp(-abs(ragged-beat*.84)*30.)*(1.-beat);
 float worn=.55+.45*smoothstep(.32,.6,fine);
 vec3 deep,lit,hot,floor_=vec3(0.);
 float k=0.;
 if(fx.x<.5){
  deep=vec3(.2,.085,.012);lit=vec3(1.15,.62,.16);hot=vec3(2.7,2.05,1.05);
  floor_=vec3(.006,.008,.022);
  // Sixteen rays, long and short in turn, over two fine rings and a ring of letters. The sun turns one way, the ring the other.
  float turn=(a/TAU+.5)*16.+clock*.1;
  float id=mod(floor(turn),16.),x=(fract(turn)-.5)*TAU/16.*r;
  bool long_=mod(id,2.)<1.;
  float from=.235,to=long_?.58:.42;
  float u=unit((r-from)/(to-from));
  float ray=(1.-smoothstep(0.,px*1.5,abs(x)-(long_?.03:.017)*(1.-u)*smoothstep(0.,.1,u)))*step(from,r)*step(r,to);
  // Each ray is cut like a gem: one side in the light.
  ray*=.45+.55*step(0.,x);
  k=ray*.95+ink(r-.2,.006,px)*.8+ink(r-.61,.004,px)*.6+ink(r-.775,.005,px)*.75;
  k+=letters(a,r,.692,.055,26.,-clock*.008,3.)*.9;
  // Stars in the night between the rays, each with its own breath.
  vec2 cell=floor(pos*15.);
  vec2 o=fract(pos*15.)-.5-.6*(vec2(random2(cell),random2(cell+9.))-.5);
  k+=exp(-length(o)*15.)*step(.72,random2(cell+31.))*(.5+.5*sin(clock*2.+40.*random2(cell+5.)))*step(.24,r)*1.1;
  k+=exp(-r*7.)*.45;
 }else if(fx.x<1.5){
  deep=vec3(.32,.03,.002);lit=vec3(1.35,.3,.022);hot=vec3(2.8,1.35,.36);
  floor_=vec3(.012,.007,.005);
  // Walls of a fortress: two eight-sided rings with towers at the corners, letters of the smiths between them.
  float side=TAU/8.;
  float b=mod(a+side*.5,side)-side*.5;
  float wall=r*cos(b),along=abs(r*sin(b));
  float corner=length(vec2(wall-.755,along-.755*tan(side*.5)));
  k=ink(wall-.755,.011,px)+ink(wall-.56,.007,px)*.8;
  k=max(k*smoothstep(.055,.065,corner),ink(corner-.058,.009,px)+(1.-smoothstep(.018,.018+px,corner))*1.2);
  k+=letters(a,r,.672,.058,24.,0.,11.)*.95;
  // Inside them the ground has broken to the melt.
  float g=seams(at*1.75+(n-.5)*.5),low=seams((at+lean*.022)*1.75+(n-.5)*.5);
  float gap=(1.-smoothstep(.05,.09,g))*(1.-smoothstep(.5,.55,wall));
  float push=.5+.5*sin(r*9.-clock*2.6+n*3.);
  k*=.6+.4*push;
  k+=(1.-smoothstep(.015,.075,low))*gap*(.55+.75*push)+exp(-g*8.)*(1.-smoothstep(.4,.55,wall))*.16;
 }else if(fx.x<2.5){
  deep=vec3(.24,.006,.002);lit=vec3(1.25,.075,.012);hot=vec3(2.9,1.1,.3);
  floor_=vec3(.012,.003,.003);
  // Cuts racing round him on five tracks, some against the others.
  k=cut(a,r,.8,3.,clock*.5,.13,.062)*1.2+cut(-a,r,.655,2.,clock*.42,.47,.04)*.8;
  k+=cut(a,r,.52,3.,clock*.72,.71,.05)*1.05+cut(-a,r,.4,2.,clock*.6,.29,.028)*.7+cut(a,r,.28,2.,clock*.95,.9,.036);
  // Old scars under them: six swords pointing outwards.
  float turn=(a/TAU+.5)*6.;
  float x=abs((fract(turn)-.5)*TAU/6.*r),u=unit((r-.3)/.42);
  float blade=(1.-smoothstep(0.,px*1.5,x-.026*(1.-u*u)))*step(.3,r)*step(r,.72)+(1.-smoothstep(0.,px*1.5,max(x-.06,abs(r-.33)-.009)));
  k+=blade*(.16+.2*worn);
  rim*=.6+.6*pow(.5+.5*sin(a*3.+clock*3.1),2.);
 }else{
  deep=mix(vec3(.26,0.,.006),vec3(.01,.06,.3),awake);lit=mix(vec3(1.15,.02,.03),vec3(.08,.55,1.5),awake);hot=mix(vec3(2.7,.42,.28),vec3(1.1,2.2,2.9),awake);
  floor_=mix(vec3(.02,0.,.001),vec3(.001,.006,.02),awake);
  // Blood drawn inwards, a heartbeat running out, two rings of letters and the star of the pact.
  float whirl=pow(.5+.5*sin(a*3.+log(r+.1)*6.3+clock*1.9+n*4.),2.6)*inside*smoothstep(.05,.3,r);
  float vein=1.-smoothstep(.012,.075,seams((at+lean*.02)*1.9+(n-.5)*.6));
  vec2 q=pos;
  float star=9.;
  for(int i=0;i<7;i++){
   float t=(float(i)*3./7.)*TAU-clock*.05,t2=t+3./7.*TAU;
   vec2 p0=vec2(sin(t),cos(t))*.5,p1=vec2(sin(t2),cos(t2))*.5;
   vec2 e=p1-p0,w=q-p0;
   star=min(star,length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.)));
  }
  k=whirl*.3+vein*inside*.4;
  float sign_=letters(a,r,.655,.075,20.,clock*.014,0.)*1.05+letters(a,r,.2,.05,8.,-clock*.03,40.)*.7;
  sign_+=ink(r-.545,.006,px)*.8+ink(r-.75,.004,px)*.55+ink(star,.005,px)*.65;
  k+=sign_*(.4+.6*still_);
 }
 k=(k*worn+wave*.3)*inside+rim*.95;
 vec3 c=mix(mix(deep,lit,smoothstep(0.,.5,k)),hot,smoothstep(.55,1.25,k))*k;
 float shut=1.-smoothstep(.97,1.,r);
 ALPHA=clamp(pool*fx.y*1.05,0.,.86)*shut;
 ALBEDO=(c+floor_*pool)*fx.y*shut;
}
