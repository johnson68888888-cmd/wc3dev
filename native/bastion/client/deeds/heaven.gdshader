// Ground that is no longer ground: a hole into the night, a chasm, a bowl of melt, a pit. The land breaks away from
// them plate by plate along its own cracks, and its thickness shows in the wall that is left.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
#include "res://world/drape.gdshaderinc"
// 0 night, 1 chasm, 2 glass, 3 pit.
uniform int kind;
// x, z and two dials of its own; then three more.
uniform vec4 dial;
uniform vec3 life;
uniform vec2 corner;
uniform float clock;
varying vec2 spot;
varying vec3 world_;
#include "res://deeds/heaven.gdshaderinc"
uniform sampler2D cliff:source_color,filter_linear_mipmap_anisotropic,repeat_enable;
// The middle of the plate of ground that `p` lies on.
vec2 plate(vec2 p){
 vec2 n=floor(p),best=p;
 float a=9.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 g=n+vec2(float(i),float(j))+.08;
  vec2 q=floor(g)+strew(floor(g))-p;
  float d=dot(q,q);
  if(d<a){a=d;best=p+q;}
 }
 return best;
}
const float PLATE=.72;
// How far inside a hole `r` metres wide the plate under `p` lies: above zero it is gone.
float gone(vec2 p,float r){
 vec2 at=plate(p*PLATE);
 return r-length(at/PLATE-dial.xy)+(strew(at*7.).x-.5)*1.5+swell(vec3(at*.4,4.))*1.6;
}
// Turf, soil and beds of rock, `down` metres under the edge.
vec3 cross_cut(vec2 hit,float down,vec2 q){
 // Brought from two sides, so that it runs along the wall whichever way that faces.
 vec2 k=abs(q)/max(abs(q.x)+abs(q.y),.01);
 float beds=swell(vec3(hit*.35,down*2.1));
 vec3 rock_x=textureLod(cliff,vec2(down*.13+beds*.02,.1+.62*abs(fract(hit.y*.17)*2.-1.)),1.).rgb*k.x;
 vec3 rock_y=textureLod(cliff,vec2(down*.13+beds*.02+.4,.1+.62*abs(fract(hit.x*.17)*2.-1.)),1.).rgb*k.y;
 vec3 rock=(rock_x+rock_y)*vec3(1.5,1.38,1.25)*(.8+.6*beds);
 vec3 soil=vec3(.085,.058,.036)*(1.+.5*surge(vec3(hit*2.3,down*4.)));
 return mix(soil,rock,smoothstep(.25,.7,down+beds*.4));
}
// What lies round a hole and is about to go: cracks along the plates, with `tint` coming up through them.
vec4 brink(vec2 p,float out_,vec3 tint){
 float near=exp(-max(out_,0.)*.75);
 float seam=border(p*PLATE);
 float line=ebb(.055,.012,seam)*smoothstep(.12,.5,near+swell(vec3(p*.8,2.))*.3);
 return vec4(tint*ebb(.13,0.,seam)*near*near*.8,line*.85);
}
vec4 night(vec2 p,vec2 slip){
 vec2 q=p-dial.xy;
 float d=length(q);
 if(d>dial.z+6.)discard;
 float in_=gone(p,dial.z);
 if(in_<0.)return brink(p,-in_,vec3(.12,.5,1.7)*life.z)*dial.w;
 // Down the line of sight until a plate that still stands is in the way.
 const float WALL=2.7;
 float down=WALL;
 if(d+length(slip)*WALL>dial.z-2.8)for(int i=1;i<=7;i++){
  float t=WALL*float(i)/7.;
  if(gone(p+slip*t,dial.z)<0.){
   // Close in on where it is met.
   float a=t-WALL/7.;
   for(int k=0;k<4;k++){
    float m=(a+t)*.5;
    if(gone(p+slip*m,dial.z)<0.)t=m;else a=m;
   }
   down=t;
   break;
  }
 }
 float turn=pow(max(1.-d/max(dial.z,.01),0.),1.4)*life.y;
 float c=cos(turn),s=sin(turn);
 vec2 wound=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
 // Clouds near the edge lie nearer than the stars below them.
 vec3 deep=heaven(wound,slip);
 float mist=smoothstep(.05,.75,surge(vec3((wound+slip*4.)*.16+vec2(clock*.05,0.),clock*.07)));
 float arm=pow(.5+.5*sin(atan(wound.x,wound.y)*2.+log(max(d,.4))*3.2-clock*.35),2.);
 deep+=mix(vec3(.01,.05,.2),vec3(.13,.05,.3),mist)*mist*(.35+.8*arm);
 vec3 light=deep*life.x+vec3(.3,.62,1.5)*exp(-d*.55)*.35*life.x;
 light*=.35+.65*smoothstep(0.,4.5,dial.z-d);
 if(down<WALL){
  vec3 rock=cross_cut(p+slip*down,down,q)*dim(.32);
  float low=down/WALL;
  light=rock*(1.-.55*low)+vec3(.07,.27,.95)*low*low*(.35+life.z);
 }
 return vec4(light,1.)*dial.w;
}
float gap(float along,float side,float jag){
 float u=abs(along/(dial.w*.5));
 float taper=pow(max(1.-u*u*u,0.),.6);
 return life.x*taper*(jag*.45+1.)-abs(side+jag*.5);
}
vec4 chasm(vec2 p,vec2 slip){
 vec2 q=p-dial.xy;
 float c=cos(dial.z),s=sin(dial.z);
 float ahead=q.x*s+q.y*c,aside=q.x*c-q.y*s;
 float jag=swell(vec3(p*.55,3.))*.5+swell(vec3(p*1.9,8.))*.2;
 float d=max(gap(ahead,aside,jag),gap(aside,ahead,jag)-(1.-life.z)*99.);
 if(d<-1.1||life.x<.02)discard;
 float inside=smoothstep(0.,.05,d);
 // The far side stands up in the line of sight.
 float down=clamp((1.35-d)*1.25,0.,1.7);
 vec3 rock=cross_cut(p+slip*down,1.7-down*.6,q)*dim(.32)*(1.-ebb(0.,1.2,d)*.6);
 vec3 deep=mix(heaven(p,slip)*1.6+vec3(.01,.05,.2),rock+vec3(.06,.24,.85)*smoothstep(.35,1.1,d)*.6,ebb(1.15,.75,d));
 float lip=ebb(.1,0.,abs(d))*smoothstep(-.1,.4,swell(vec3(p*1.7,clock*.8)));
 return vec4(deep*inside+vec3(.5,.8,1.7)*lip*life.y,inside);
}
// A bowl of melted ground: crust in plates over the melt, white only in the middle and only at first, dark glass after.
// The third dial but one: 1 while it is no more than light under the cracks.
vec4 glass(vec2 p,vec3 eye){
 vec2 q=p-dial.xy;
 float far=length(q)/max(dial.z,.01);
 if(far>1.25||life.x<.01)discard;
 float rough=surge(vec3(p*.55,5.));
 float d=far+rough*.22;
 if(d>1.)discard;
 vec2 warp=vec2(swell(vec3(p*1.1,1.)),swell(vec3(p*1.1,7.)))*.3;
 float seam=border(p*.62+warp);
 float heat=clamp(dial.w*1.15-d*.75+rough*.18,0.,1.);
 float grit=surge(vec3(p*2.6,9.));
 // Rafts of crust close over it from the rim inwards.
 float gap=mix(.03,.5,heat*heat);
 float open=ebb(gap,gap*.35,seam);
 float flow=surge(vec3(p*.8+warp,clock*.25));
 vec3 melt=blaze(clamp(heat*1.05+flow*.3-seam*.35,0.,1.15))*(1.+heat*.7);
 vec3 sheen=vec3(.1,.17,.27)*pow(max(swell(vec3(p*.35+eye.xz*3.,2.))*.5+.5,0.),4.);
 vec3 crust=(vec3(.03,.027,.027)*(1.+grit)+sheen*.5*(1.-heat))*dim(.4)+blaze(heat*.62+rough*.2)*heat*.22;
 // The bowl: its near side lies in its own shade.
 crust*=.75+.45*clamp(dot(q/max(dial.z,.01),eye.xz),-1.,1.);
 vec3 cold=vec3(.05,.24,.75)*ebb(.045,.0,seam)*(1.-heat)*smoothstep(-.1,.3,flow);
 vec3 ink=mix(crust,melt,open*smoothstep(.02,.2,heat))+cold;
 float cover=ebb(1.,.86,d)*life.x*mix(.94,open*smoothstep(.0,.4,heat+.2)*.85,life.y);
 return vec4(ink*cover,cover);
}
// Seen into: rock down its sides in layers, the night at the bottom, blue light in it.
vec4 pit(vec2 p,vec3 eye){
 vec2 q=p-dial.xy;
 if(dial.w<.05||length(q)>dial.z+6.)discard;
 float d=gone(p,dial.z);
 // The wall itself runs in bays behind the broken edge.
 vec2 way=q/max(length(q),.01);
 float r=max(dial.z,.01)+1.+swell(vec3(way*2.6,4.))*1.1+swell(vec3(way*7.,1.))*.4;
 if(d<0.)return brink(p,-d,vec3(.12,.5,1.7)*min(life.x+.3,1.));
 vec2 slip=eye.xz/max(abs(eye.y),.3);
 float a=max(dot(slip,slip),.001),b=dot(q,slip),c=min(dot(q,q)-r*r,0.);
 // The line of sight goes on down until it meets the side or the bottom.
 float reach=(sqrt(max(b*b-a*c,0.))-b)/a;
 float down=min(reach,dial.w);
 vec2 hit=p+slip*down;
 float deep=down/dial.w;
 // Alcoves and ledges, so that the wall is no pipe.
 vec3 rock=cross_cut(hit,down,hit-dial.xy)*(1.+.7*swell(vec3(hit*.9,down*.6)))*dim(.32);
 rock*=mix(1.05,.22,smoothstep(0.,.75,deep));
 float veins=ebb(.05,0.,abs(swell(vec3(hit*.6,down*.45))))*smoothstep(.35,.9,deep);
 vec3 side=rock+vec3(.06,.25,.95)*(veins*.7+deep*deep*.4)*life.y;
 vec3 bottom=heaven(p,slip*dial.w*.12)*.9+vec3(.006,.03,.12)*life.y;
 vec3 ink=mix(side,bottom,smoothstep(dial.w*.97,dial.w,reach));
 return vec4(ink,1.);
}
void vertex(){
 spot=VERTEX.xz+corner;
 world_=vec3(spot.x,elevation(spot)+.035,spot.y);
 world_+=normalize(CAMERA_POSITION_WORLD-world_)*.06;
 VERTEX=(VIEW_MATRIX*vec4(world_,1.)).xyz;
}
void fragment(){
 vec3 eye=normalize(world_-CAMERA_POSITION_WORLD);
 vec2 slip=eye.xz/max(abs(eye.y),.35);
 vec4 ink=kind==0?night(spot,slip):kind==1?chasm(spot,slip):kind==2?glass(spot,eye):pit(spot,eye);
 ALBEDO=ink.rgb;
 ALPHA=ink.a;
}
