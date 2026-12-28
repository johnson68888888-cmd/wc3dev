// Ground that is no longer ground, value for value as in the web game: night over it, a chasm, glass, a pit.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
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
float toss(vec2 p,float k){return fract(sin(dot(p,vec2(127.1+k,311.7-k)))*43758.5453);}
float stars(vec2 p,float few){
 vec2 cell=floor(p);
 float big=toss(cell,9.);
 if(big<=few)return 0.;
 float far=length(fract(p)-(vec2(toss(cell,1.),toss(cell,5.))*.7+.15));
 return (1.-smoothstep(0.,(big-few)*.16+.035,far))*(sin(clock*(big*5.+2.)+big*40.)*.25+.8);
}
// The sky as it lies `p` below or behind: dust lanes and three depths of stars.
vec3 heaven(vec2 p,vec2 slip){
 vec2 deep=p+slip*9.;
 float lane=smoothstep(.42,.85,surge(vec3(deep*.11,3.))*.5+.5);
 vec3 veil=mix(vec3(.004,.008,.03),vec3(.03,.12,.46),lane)
  +vec3(.2,.05,.36)*smoothstep(.5,.95,surge(vec3(deep*.17,8.))*.5+.5);
 float points=stars((p+slip*3.)*1.15,.72)*1.7+stars((p+slip*7.)*1.9,.7)*1.05+stars((p+slip*14.)*2.7,.66)*.55;
 return veil+vec3(.85,1.05,1.5)*points;
}
vec4 night(vec2 p,vec2 slip){
 vec2 q=(p-dial.xy)/max(dial.z,.01);
 float d=length(q);
 float rim=d+swell(vec3(q/max(d,.01)*6.5,clock*.6))*.022;
 if(rim>1.04)discard;
 float turn=pow(max(1.-d,0.),1.6)*life.y;
 float c=cos(turn),s=sin(turn);
 vec2 wound=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*dial.z;
 float inside=ebb(1.,.86,rim);
 float edge=ebb(.05,0.,abs(rim-.97))+ebb(.2,0.,abs(rim-.95))*.22;
 vec3 light=heaven(wound,slip)*life.x*inside+vec3(.16,.6,1.9)*edge*life.z;
 return vec4(light*smoothstep(0.,.2,dial.w),inside*dial.w);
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
 float inside=smoothstep(0.,.06,d);
 vec3 rock=vec3(.05,.055,.075)*(surge(vec3(p*1.4,d*2.))*.6+.7);
 vec3 deep=mix(heaven(p,slip)*1.5,rock,ebb(1.1,0.,d)*.85);
 float lip=ebb(.16,0.,abs(d))*1.5+exp(min(d,0.)*4.5)*(1.-inside)*.4;
 return vec4(deep*inside+vec3(.95,1.15,1.7)*lip*life.y,inside);
}
// It cools from the rim: white, gold, and then clear dark blue.
vec4 glass(vec2 p,vec3 eye){
 vec2 q=p-dial.xy;
 float d=length(q)/max(dial.z,.01)+swell(vec3(p*.5,5.))*.09;
 if(d>1.||life.x<.01)discard;
 vec2 warp=vec2(swell(vec3(p*1.1,1.)),swell(vec3(p*1.1,7.)))*.3;
 float crack=ebb(.05,.004,border(p*.42+warp));
 float sheen=pow(swell(vec3(p*.35+eye.xz*3.,2.))*.5+.5,3.);
 float heat=clamp(dial.w-d*.35,0.,1.);
 vec3 cold=vec3(.012,.03,.06)+vec3(.1,.2,.34)*sheen;
 vec3 melt=mix(vec3(.9,.34,.06),vec3(2.1,1.75,1.2),heat)*pow(heat,1.3)*(swell(vec3(p*.8,clock*.5))*.25+.85);
 vec3 seams=mix(vec3(.12,.45,1.1),vec3(2.,1.4,.7),heat)*crack*(heat*.9+.35);
 float cover=ebb(1.,.82,d)*life.x*.88;
 return vec4((cold+melt+seams)*cover,cover);
}
// Seen into: rock down its sides in layers, the night at the bottom, blue light in it.
vec4 pit(vec2 p,vec3 eye){
 vec2 q=p-dial.xy;
 float jag=swell(vec3(q/max(length(q),.01)*2.6,4.))*.5+swell(vec3(p*.9,8.))*.35;
 float r=max(dial.z,.01)+jag;
 float d=r-length(q);
 if(d<-1.||dial.w<.05)discard;
 float inside=smoothstep(0.,.08,d);
 vec2 slip=eye.xz/max(abs(eye.y),.3);
 float a=max(dot(slip,slip),.001),b=dot(q,slip),c=min(dot(q,q)-r*r,0.);
 // The line of sight goes on down until it meets the side or the bottom.
 float reach=(sqrt(max(b*b-a*c,0.))-b)/a;
 float down=min(reach,dial.w);
 vec2 hit=p+slip*down;
 float deep=down/dial.w;
 float layers=swell(vec3(hit*.35,down*2.4))*.5+.5;
 float grit=surge(vec3(hit*1.3,down*1.7));
 vec3 rock=mix(vec3(.2,.16,.12),vec3(.035,.045,.085),deep)*(layers*.9+.4)*(grit*.7+.85);
 float veins=ebb(.07,0.,abs(swell(vec3(hit*.7,down))))*deep;
 vec3 side=rock+vec3(.08,.3,1.1)*(veins*1.2+deep*deep*.35)*life.y;
 vec3 bottom=heaven(p,slip*dial.w*.12)*.9+vec3(.006,.03,.12)*life.y;
 vec3 ink=mix(side,bottom,smoothstep(dial.w*.97,dial.w,reach));
 float lip=ebb(.14,0.,abs(d))+exp(min(d,0.)*4.)*(1.-inside)*.35;
 return vec4(ink*inside+vec3(.3,.55,1.2)*lip*life.x,inside);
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
