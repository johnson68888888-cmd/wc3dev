// What the ground does under a hero whose aura runs. The patch goes with him, but its grain lies in the world, so that
// the ground itself seems to answer. Kinds: 0 the watcher's light, 1 the smith's seams, 2 the fury's wind, 3 the pact's blood.
// fx: kind, strength, speed over the ground, how long he has stood still 0..1.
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
void vertex(){
 fx=INSTANCE_CUSTOM;
 pos=VERTEX.xz;
 size=length(MODEL_MATRIX[0].xyz);
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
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
void fragment(){
 float n=surf(at*1.1+clock*.05);
 float d=length(pos)+(n-.5)*.5;
 float a=atan(pos.x,pos.y);
 float body=1.-smoothstep(.45,.98,d);
 vec3 light=vec3(0.);
 float dark=0.;
 if(fx.x<.5){
  // Dawn light sifting down through leaves nobody sees, and grass bowing before a slow wind.
  float leaf=surf(at*3.1+vec2(clock*.13,clock*.08)+n*.6);
  float dapple=smoothstep(.5,.6,leaf);
  float rim=exp(-abs(leaf-.52)*34.);
  float ray=pow(.5+.5*sin(a*7.+cloud(vec2(a*2.,clock*.25))*7.-clock*.22),5.)*smoothstep(.1,.5,d);
  light=vec3(1.,.74,.4)*body*(dapple*.24+rim*.2+ray*.3);
 }else if(fx.x<1.5){
  // The joints of the ground run with the heat of his forge. It goes out from him in slow beats.
  float g=seams(at*1.5+(n-.5)*.5);
  float beat=.5+.5*sin(length(pos)*7.-clock*2.6+n*3.);
  float line=(1.-smoothstep(.012,.055,g))*body*smoothstep(.3,.56,n+.25*beat);
  float halo=exp(-g*9.)*body;
  light=mix(vec3(.95,.13,.008),vec3(2.3,1.05,.24),line*(.35+.65*beat))*(line*1.35+halo*halo*.36*(.5+beat));
  dark=halo*.34;
 }else if(fx.x<2.5){
  // Torn streaks of heat race round him, never a closed ring.
  float swirl=a/TAU*3.+log(length(pos)+.12)*1.15-clock*.75;
  float torn=surf(vec2(swirl*5.,length(pos)*5.-clock*.6));
  float streak=smoothstep(.5,.78,torn)*smoothstep(.12,.34,d)*body;
  float edge=smoothstep(.68,.86,torn)*body;
  light=mix(vec3(.75,.035,.008),vec3(2.2,.62,.1),edge)*streak*.75;
  dark=streak*.35;
 }else{
  // Blood drawn inwards through the cracks, a heartbeat running out, and the runes of the pact while he stands.
  float vein=(1.-smoothstep(.01,.09,seams(at*1.75+(n-.5)*.8)))*body;
  float whirl=pow(.5+.5*sin(a*3.+log(length(pos)+.1)*6.3+clock*1.6+n*5.),2.6)*body*smoothstep(.05,.3,d);
  float beat=fract(clock*.62);
  float wave=exp(-abs(d-beat*.9)*26.)*(1.-beat);
  float many=17.;
  float turn=(a/TAU+.5+clock*.012)*many;
  float r=length(pos);
  float id=mod(floor(turn),many);
  float y=(r-.6)/.085;
  float stroke=0.;
  if(abs(y)<1.25){
   float s=rune(vec2((fract(turn)-.5)*TAU*.6/many/.085,y),id,1.);
   stroke=(1.-smoothstep(.07,.16,s))+.4*exp(-s*5.)*(1.-smoothstep(1.,1.25,abs(y)));
  }
  stroke*=smoothstep(.3,.6,surf(at*1.6+vec2(clock*.12,3.)))*(.22+.78*fx.w);
  float k=vein*.42+whirl*.38+wave*.4+stroke*.95;
  light=mix(vec3(.5,.006,.012),vec3(2.1,.16,.1),smoothstep(.35,1.1,k))*k*.95;
  dark=body*(.5+.25*whirl);
 }
 ALBEDO=light*fx.y;
 ALPHA=clamp(dark*fx.y,0.,.8);
}
