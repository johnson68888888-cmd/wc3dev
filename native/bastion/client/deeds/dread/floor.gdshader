// What the ground does under a lord that only stands there. The patch goes with him, its grain lies in the world.
// fx: kind, strength, his way over the ground in metres a second.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://deeds/dread/tone.gdshaderinc"
#include "res://world/drape.gdshaderinc"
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
 VERTEX.y=(elevation(at)+.05-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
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
 int k=int(fx.x+.5);
 float style=SOIL[k];
 float n=surf(at*.55),fine=surf(at*1.7+n);
 float d=length(pos)+(n-.5)*.75+(fine-.5)*.18;
 if(d>1.02||fx.y<.02)discard;
 float body=1.-smoothstep(.38,.98,d);
 float calm=1.-smoothstep(.3,3.,length(fx.zw))*.5;
 vec3 light=vec3(0.);
 float dark=0.;
 float beat=.5+.5*sin(length(pos)*5.-clock*1.7+n*5.);
 if(style<.5){
  // Few wide cracks, hair cracks near them, and places where nothing happens. The heat runs out along them in slow beats.
  vec2 bent=at+vec2(n-.5,fine-.5)*1.1;
  float g=seams(bent*.62),h=seams(bent*1.9+7.);
  float open=smoothstep(.34,.6,surf(at*.4+13.)+body*.3);
  float wide=(1.-smoothstep(.01,.05+.03*fine,g))*open;
  float hair=(1.-smoothstep(.01,.06,h))*(1.-smoothstep(.1,.4,g))*open*.55;
  float line=max(wide,hair)*body;
  float heat=line*(.3+.7*beat)*(.55+.6*fine);
  float halo=exp(-g*8.)*open*body;
  vec3 hot=HOT[k],mid=MID[k];
  // One side of the broken machine is cold, the other burns.
  if(k==11){float side=smoothstep(.42,.58,n);mid=mix(vec3(.04,.25,.9),vec3(1.15,.22,.02),side);hot=mix(HOT[11],vec3(2.3,1.05,.22),side);}
  light=mix(LOW[k],mid,smoothstep(.05,.4,heat))*(line*1.1+halo*halo*.3*(.4+beat))+hot*smoothstep(.45,.95,heat)*line*.8;
  dark=halo*.5+body*.3;
 }else if(style<1.5){
  // Breath creeps outwards in torn banks and the ground pales under it. Of grief it is drawn in to him instead.
  // Two waves of the same grain take turns, so that it flows without end and never jumps.
  float in_=k==4?-1.:1.;
  vec2 way=normalize(pos+1e-4)*in_;
  float lot=clock*.16+n*.35,p1=fract(lot),p2=fract(lot+.5),mixes=abs(p1*2.-1.);
  vec2 bend=vec2(n-.5,fine-.5)*2.6;
  float w1=surf(at*.62+bend-way*p1*1.5),w2=surf(at*.62+bend-way*p2*1.5+5.3);
  float w=mix(w1,w2,mixes);
  float thread=mix(pow(1.-abs(w1*2.-1.),16.),pow(1.-abs(w2*2.-1.),16.),mixes);
  float bank=smoothstep(.46,.74,w)*body;
  light=mix(LOW[k],MID[k],.35+.5*thread)*(bank*.5+thread*.55*body)*(.55+.5*beat)+HOT[k]*pow(thread,3.)*bank*.5;
  dark=(bank*.4+body*.34)*(k==4?1.25:1.);
 }else if(style<2.5){
  // It lies wet in the hollows, thickest where most has fallen, and the sky glides over it.
  // Several pools that run together, never one round one.
  float hollow=surf(at*.34+21.);
  float deep=body*.62-.42+(hollow-.4)*1.9+(fine-.5)*.22;
  float cover=smoothstep(.1,.16,deep)*smoothstep(1.,.7,d);
  float e=.09;
  float drift=clock*.05;
  vec2 slope=vec2(surf(at*.8+vec2(e,drift))-surf(at*.8+vec2(-e,drift)),surf(at*.8+vec2(drift,e))-surf(at*.8+vec2(drift,-e)))/e;
  float rim=smoothstep(.1,.15,deep)*(1.-smoothstep(.15,.27,deep));
  vec3 up=normalize(vec3(-slope.x*.13,1.,-slope.y*.13));
  vec3 to=normalize((INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz);
  vec3 back=reflect(-to,up);
  float shine=pow(max(dot(back,normalize(vec3(-.35,.85,-.3))),0.),70.);
  float sky=pow(1.-max(dot(to,up),0.),3.);
  float vein=pow(1.-abs(surf(at*.7+fine*.7+clock*.03)*2.-1.),12.);
  // Thin at the edge it shows its colour, deep it is nearly black.
  light=mix(LOW[k]*.8,MID[k]*.17,clamp(rim*.8+.12+.25*fine,0.,1.))*cover+(vec3(.5,.52,.56)*sky*.16+(MID[k]*.35+.08)*shine*.35)*cover+MID[k]*vein*cover*(.12+.3*beat);
  // Bile works, slowly, in blisters that open.
  if(k==3){
   vec2 c=at*2.1,b=floor(c),f=fract(c)-.5;
   float o=random2(b),u=fract(clock*(.25+.3*o)+o*7.);
   float r=length(f-(vec2(random2(b+3.),random2(b+9.))-.5)*.5);
   float ring=smoothstep(.05,0.,abs(r-.2*u))*(1.-u);
   light+=MID[k]*(ring*.5+smoothstep(.2*u,.0,r)*.18*(1.-u))*cover;
  }
  dark=cover*mix(.7,.93,smoothstep(.12,.4,deep));
 }else{
  // Black glass has run over the stones: sharp plates with a cold light under their edges.
  vec2 bent=at+vec2(n-.5,fine-.5)*.5;
  float g=seams(bent*.95);
  float hollow=surf(at*.34+21.);
  float open=smoothstep(.1,.17,body*.72-.4+(hollow-.42)*1.9)*smoothstep(1.,.75,d);
  float edge=(1.-smoothstep(.008,.045,g))*open;
  float tilt=random2(floor(bent*.95)+floor(n*5.));
  vec3 to=normalize((INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz);
  float sky=pow(1.-max(to.y,0.),2.)*.4+.05*tilt;
  light=vec3(.05,.045,.1)*(.35+sky)*open+MID[k]*edge*(.35+.8*beat)+HOT[k]*pow(edge,3.)*beat*.5+MID[k]*exp(-g*16.)*open*.16;
  dark=open*.88;
 }
 float go=min(fx.y,1.4)*calm*(1.-smoothstep(.9,1.,length(pos)));
 ALBEDO=light*go;
 ALPHA=clamp(dark*go,0.,.9);
}
