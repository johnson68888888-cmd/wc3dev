// What the water does to the ground, in one draw: wet sand that dries where it lies, foam that thins out, the warnings of
// every cast with their exact edges, the rift and the shadow that swims under it.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
const float WIDE=38.;
uniform sampler2D field:filter_linear,repeat_enable;
uniform vec2 corner;
uniform float clock;
uniform vec4 box[10];
uniform vec4 way[10];
uniform vec4 state[10];
uniform int zones=0;
uniform vec4 rift;
uniform vec2 rift_way;
uniform vec4 shade;
varying vec2 spot;
void vertex(){
 spot=VERTEX.xz+corner;
 vec3 p=vec3(spot.x,elevation(spot)+.045,spot.y);
 // Towards the eye, so that the ground never shows through it.
 p+=normalize(CAMERA_POSITION_WORLD-p)*.05;
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz;
}
// rgb: light of the edges and the ripples, w: how far the ground inside is darkened.
vec4 warnings(vec2 p,float rough,float grit){
 vec4 sum=vec4(0.);
 for(int i=0;i<zones;i++){
  vec4 b=box[i],w=way[i],s=state[i];
  vec2 d=p-b.xy;
  float ahead=dot(d,w.xy),side=d.x*w.y-d.y*w.x,far=length(d);
  float disc=far-b.z;
  float strip=max(abs(side)-b.z,abs(ahead)-b.w);
  float fan=max(disc,(abs(atan(side,ahead))-b.w)*far);
  float gap=(w.z<.5?disc:(w.z<1.5?strip:fan))+rough*.38+grit*.16;
  float inside=ebb(.06,-.35,gap);
  float run=w.z>.5&&w.z<1.5?ahead/b.w*.5+.5:far/b.z;
  float flow=mix(run,1.-run,w.w);
  // Ripples chase each other faster as the blow comes near, and the lit front meets the edge with it.
  float beat=run*9.+clock*mix(-3.,3.,w.w)*(s.x*1.6+.7);
  float ripple=smoothstep(.72,1.,sin(beat+rough*1.6))*(grit*.4+.6);
  // The edge is a lip of scum the water pushed there: it is broken, it creeps and it whitens as the blow comes near.
  float front=ebb(.05,0.,abs(flow-s.x+rough*.05))*smoothstep(-.1,.4,grit);
  float torn=smoothstep(-.3,.3,rough+grit*.8+s.x*.2);
  float rim=(ebb(.13,.01,abs(gap+.08))*.8+ebb(.7,0.,abs(gap+.4))*max(grit,0.)*.5)*torn*(s.x*.5+.6);
  float light=(ripple*.2+front*.42)*inside+rim;
  sum+=vec4(vec3(.24,.33,.33)*light*s.y*dim(.45),inside*s.y);
 }
 return min(sum,vec4(1.4,1.4,1.4,1.));
}
vec2 turned(vec2 d){return vec2(dot(d,rift_way),d.x*rift_way.y-d.y*rift_way.x);}
vec4 under(vec2 p,float rough,float grit){
 if(rift.w<.01&&shade.w<.01)return vec4(0.);
 vec2 q=turned(p-rift.xy);
 // A torn mouth: long across the lane, never a clean circle.
 float hole=length(vec2(q.x/(rift.z*.72),q.y/rift.z))+rough*.3+grit*.05;
 float k=hole/max(rift.w,.01),there=smoothstep(.02,.2,rift.w);
 float open=ebb(1.,.86,k)*there;
 float lip=ebb(.13,0.,abs(k-1.02-grit*.05))*smoothstep(-.35,.3,grit+rough*.6)*there;
 vec2 w=turned(p-shade.xy);
 float size=max(shade.z,.01);
 float u=w.x/(size*.5),v=abs(w.y/size);
 float body=v-ebb(1.05,.1,abs(u))*.19*(u*.35+1.)+max(abs(u)-1.05,0.);
 float fins=max(v-.36,abs(u-.2+v*.9)-.13);
 float fluke=max(v-.25,abs(u+1.02+v*.5)-.1);
 float shape=min(min(body,fins),fluke);
 float dark=ebb(.12,-.12,shape+rough*.07)*shade.w;
 float swirl=swell(vec3(q*.7,clock*1.2));
 vec3 c=mix(vec3(.002,.012,.02),vec3(.004,.035,.045),swirl*.5+.4)*open+vec3(.34,.42,.42)*lip*(grit*.4+.6)*.8;
 float gleam=ebb(.09,0.,abs(shape))*shade.w*(grit*.4+.6)*.16;
 c=c*(1.-dark*.9)+vec3(.12,.24,.26)*gleam;
 return vec4(c,max(open*.96,max(lip*.7,dark*.94)));
}
void fragment(){
 vec2 p=spot;
 float rough=surge(vec3(p*.55,3.));
 float grit=swell(vec3(p*2.7,8.));
 // The field is a window: what lies at its rim thins out instead of ending in a line.
 vec2 off=abs(p-corner);
 float near=ebb(WIDE*.5,WIDE*.5-5.,max(off.x,off.y)+rough*2.);
 vec2 bent=p+vec2(rough*.5,-rough*.4)+grit*.06;
 vec3 mark=textureLod(field,bent/(128.*.32),0.).rgb*near;
 vec4 warn=warnings(p,rough,grit);
 vec4 deep=under(p,rough,grit);
 if(mark.x+mark.y+mark.z+warn.w+deep.w+warn.y<.012)discard;
 float foam=mark.x,wet=mark.y,film=mark.z;
 // Threads of foam: three sizes of warped ridges, not a net of cells.
 vec2 drift=p+vec2(rough,-rough)*1.3+clock*vec2(.13,.08);
 float web=(1.-abs(swell(vec3(drift*.62,clock*.16+1.))))*.46+(1.-abs(swell(vec3(drift*1.7,clock*.16+5.))))*.32
  +(1.-abs(swell(vec3(drift*4.4,clock*.16+9.))))*.22;
 float lace=smoothstep(.86,.985,web+foam*.13+grit*.02);
 // Foam is a heap of small bubbles: it is eaten away from its thin places and never lies as a smooth white skin.
 float froth=0.;
 if(foam>.03)froth=swell(vec3(drift*7.3,clock*.5))*.6+swell(vec3(drift*17.,clock*.7+4.))*.55;
 float cover=smoothstep(.12,.6,film+rough*.25);
 float damp=smoothstep(.02,.8,wet+rough*.3*smoothstep(0.,.3,wet))*.5;
 // The film shivers: its slopes catch the sun and the sky.
 vec3 eye=normalize(CAMERA_POSITION_WORLD-vec3(p.x,elevation(p),p.y));
 float glint=0.,sky=0.;
 if(wet+film>.03){
  vec2 q=p*2.3+rough*.7;
  float t=clock*.9,mid=swell(vec3(q,t)),e=.12;
  vec3 n=normalize(vec3((mid-swell(vec3(q+vec2(e,0.),t)))*2.1,1.,(mid-swell(vec3(q+vec2(0.,e),t)))*2.1)*vec3(1.,1.,1.)+vec3(grit*.05,0.,-grit*.05));
  sky=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  glint=pow(clamp(dot(n,normalize(eye+vec3(.45,.75,.3))),0.,1.),240.);
 }
 vec3 water=mix(vec3(.01,.032,.036),vec3(.035,.085,.09),rough*.5+.45)+vec3(.2,.26,.28)*sky+vec3(.5,.52,.48)*glint;
 float heap=lace*smoothstep(.05,.5,foam)*.8+smoothstep(.55,1.2,foam+web*.5-.3)*.6;
 vec3 white=vec3(.36,.41,.4)*smoothstep(.12,1.15,heap+froth*1.15)*(.72+froth*.7);
 float a=max(damp,cover*.6);
 vec3 c=vec3(.012,.022,.026)*damp*(1.-cover)+water*cover*.62+(vec3(.1,.13,.14)*sky+vec3(.4,.42,.4)*glint)*damp*(1.-cover);
 float whole=min(white.y*1.7,.85);
 c=(c*(1.-whole)+white)*dim(.42);
 a=a*(1.-whole)+whole;
 float shadow=warn.w*.44;
 c=c*(1.-shadow)+warn.rgb;
 a=a*(1.-shadow)+shadow;
 ALBEDO=c*(1.-deep.w)+deep.rgb;
 ALPHA=clamp(a*(1.-deep.w)+deep.w,0.,1.);
}
