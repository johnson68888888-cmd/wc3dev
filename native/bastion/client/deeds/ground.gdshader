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
  float gap=(w.z<.5?disc:(w.z<1.5?strip:fan))+grit*.05;
  float inside=ebb(.03,-.05,gap);
  float run=w.z>.5&&w.z<1.5?ahead/b.w*.5+.5:far/b.z;
  float flow=mix(run,1.-run,w.w);
  // Ripples chase each other faster as the blow comes near, and the lit front meets the edge with it.
  float beat=run*9.+clock*mix(-3.,3.,w.w)*(s.x*1.6+.7);
  float ripple=smoothstep(.72,1.,sin(beat+rough*1.6))*(grit*.4+.6);
  float front=ebb(.05,0.,abs(flow-s.x))*.8;
  float rim=ebb(.15,.02,abs(gap+.12))*clamp(rough*.8+.9,.45,1.2)*(s.x*.7+.65);
  float light=(ripple*.24+front*.35)*inside+rim;
  sum+=vec4(vec3(.13,.5,.53)*light*s.y,inside*s.y);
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
 float lip=ebb(.2,0.,abs(k-1.))*there;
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
 c=c*(1.-dark*.9)+vec3(.25,.9,.95)*gleam;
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
 float cover=smoothstep(.12,.6,film+rough*.25);
 float glint=smoothstep(.55,.8,swell(vec3(p*1.7,clock*.8))+grit*.3);
 float damp=smoothstep(.03,.5,wet+rough*.2)*.5;
 vec3 water=mix(vec3(.01,.032,.036),vec3(.035,.085,.09),rough*.5+.45+glint*.3);
 vec3 white=vec3(.4,.46,.46)*(lace*smoothstep(.05,.5,foam)+smoothstep(.5,1.1,foam+web*.5-.3)*.55);
 float a=max(damp,cover*.6);
 vec3 c=vec3(.012,.022,.026)*damp*(1.-cover)+water*cover*.62+vec3(.1,.16,.18)*damp*glint*.45;
 float whole=min(white.y*1.7,.85);
 c=(c*(1.-whole)+white)*dim(.42);
 a=a*(1.-whole)+whole;
 float shadow=warn.w*.45;
 c=c*(1.-shadow)+warn.rgb;
 a=a*(1.-shadow)+shadow;
 ALBEDO=c*(1.-deep.w)+deep.rgb;
 ALPHA=clamp(a*(1.-deep.w)+deep.w,0.,1.);
}
