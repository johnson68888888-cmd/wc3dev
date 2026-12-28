// The five calamities. Pose data is read as in actor.gdshader. Light lives in the painted runes, seams and flesh of each body.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform sampler2D poses : filter_nearest, repeat_disable;
uniform int rows;
uniform int width;
uniform int kind;
uniform bool single=true;
uniform vec3 tint=vec3(1.);
uniform float hurt=0.;
uniform float flare=.3;
uniform float clock=0.;
uniform float pose=0.;
uniform float backtime=0.;
// How far it is burnt from a wound outwards 0..1, how much of it is ash 0..1, how much fire is in its sword.
uniform float burnt=0.;
uniform vec3 wound=vec3(0.);
uniform float gone=0.;
uniform float burn=1.;
// How far blood has climbed her dress 0..1, how strongly it moves in what is red, how bright her eyes are.
uniform float dye=0.;
uniform float stir=0.;
uniform float gaze=0.;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
#include "res://deeds/steel.gdshaderinc"
varying vec3 rest;
varying vec3 bent;
float speck(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 n=i.x+i.y*57.+i.z*113.+vec4(0.,57.,113.,170.);
 vec4 a=mix(fract(sin(n)*43758.5),fract(sin(n+1.)*43758.5),f.x);
 return mix(mix(a.x,a.y,f.y),mix(a.z,a.w,f.y),f.z);
}
float wave(vec3 p){return speck(p)*2.-1.;}
vec4 frame(int i,int slot){
 return texelFetch(poses,ivec2(i%width, i/width + slot*rows),0);
}
vec3 unfold(float w){
 uint bits=packHalf2x16(vec2(w,0.))&65535u;
 uint code=(bits&32767u)-1024u+(bits>>15u)*30720u;
 vec2 e=vec2(float(code/247u),float(code%247u))/123.-1.;
 vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
 float t=max(-n.z,0.);
 n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
void vertex(){
 int f=int(pose);
 float t=fract(pose);
 int nf=t>.001?f+1:f;
 vec4 here=frame(VERTEX_ID,f);
 vec4 next=nf==f?here:frame(VERTEX_ID,nf);
 rest=VERTEX;
 VERTEX=mix(here.xyz,next.xyz,t);
 bent=VERTEX;
 NORMAL=normalize(mix(unfold(here.w),unfold(next.w),t));
}
vec3 iron(float k){
 return mix(mix(vec3(0.),vec3(.75,.06,.008),smoothstep(.02,.35,k)),mix(vec3(2.1,.5,.06),vec3(2.9,1.9,.95),smoothstep(.9,1.5,k)),smoothstep(.3,.95,k));
}
// The bone emperor: green fire in the cracks of old bone and in his red runes.
vec3 bone(vec3 c){
 float old=smoothstep(.05,.22,c.g)*smoothstep(.62,.78,c.g/max(c.r,.01));
 float rune=smoothstep(.05,.16,c.r-max(c.g,c.b)*1.5);
 float crack=smoothstep(.16,0.,abs(wave(rest*4.6-vec3(0.,clock*.05,0.))));
 float lick=wave(rest*4.-vec3(0.,clock*.4,0.))*.25+.6;
 return mix(vec3(.05,.9,.42),vec3(.8,2.,1.3),min(1.,flare*.45))*(crack*old+rune*.7)*lick*flare;
}
// The fallen emperor: violet stone holds the light, and a thin line keeps his outline against a dark field.
vec3 night(vec3 own,vec3 c,float graze){
 float stone=smoothstep(.03,.24,c.b-c.g)*smoothstep(.05,.3,(c.b+c.r)*.5);
 return mix(vec3(.5,.1,1.15),vec3(1.5,1.2,2.4),min(1.,flare*.35))*stone*(.35+flare)+vec3(.2,.16,.42)*graze+own*.12;
}
// Awake he is burnished bronze that shows its own form where no light falls. A crystal burns in his chest, and his eyes.
vec3 dawn(vec3 own,vec3 c,float graze){
 float glow=.35+flare,violet=(c.b-c.g)*3.;
 float stone=smoothstep(.03,.24,c.b-c.g)*smoothstep(.05,.3,(c.b+c.r)*.5);
 float heart=ebb(1.25,.75,length((rest-vec3(1.45,10.25,0.))/vec3(.5,1.035,.34)));
 float climb=surge(vec3(rest.z*2.2,rest.y*1.5-clock*.9,rest.x*2.2))*.5+.5;
 vec3 eye=rest-vec3(1.36,12.52,sign(rest.z)*.235);
 float out_=eye.z*sign(rest.z);
 float eyes=ebb(1.15,.55,length(vec2(out_/.2,(eye.y-out_*.5)/.075)))*ebb(.5,.3,abs(eye.x));
 float lilac=smoothstep(0.,.35,violet);
 return mix(vec3(1.25,.34,.03),vec3(2.6,1.7,.7),min(glow*.35,1.))*stone*.05*glow+vec3(.34,.15,.05)*graze+own*vec3(.2,.15,.135)
  +(soul_fire((1.-pow(graze,.333))*.55+climb*.6-.1)*heart*(lilac*.85+.15)+vec3(2.6,1.9,3.2)*eyes*(lilac*.8+.2))*(glow*.4+.45);
}
// The widow: white silk that drinks blood from the hem upwards. Awake it breathes in her wings, and her eyes are slits.
vec3 silk(inout vec3 own,float graze){
 float red=smoothstep(.05,.3,own.r-own.g);
 vec3 light=own*.07+vec3(.24,.006,.014)*graze*(red+.08);
 float moves=smoothstep(-.5,.9,swell(bent*.2-vec3(0.,clock*.55,0.)))*.85+.1;
 light+=vec3(.42,.003,.009)*red*moves*stir;
 if(gaze>0.){
  float slit=0.;
  for(int i=0;i<2;i++){
   vec2 at=i==0?vec2(18.36,.6):vec2(18.45,-.11);
   float off=length(vec2((rest.z-at.y)/.19,(rest.y-at.x)/.062));
   slit+=ebb(1.,.35,off)+ebb(2.4,.6,off)*.1;
  }
  light+=vec3(2.6,.1,.13)*slit*smoothstep(.02,.1,rest.x)*ebb(.9,.6,rest.x)*gaze;
 }
 if(dye>0.){
  float line=dye*1.35-.12-bent.y/21.+swell(bent*.8)*.05+swell(bent*2.9)*.02;
  float wet=smoothstep(0.,.05,line);
  light=light*(1.-wet*.7)+vec3(.5,.012,.018)*smoothstep(0.,.02,line)*ebb(.09,.03,line);
  own=mix(own,vec3(.42,.006,.014)*(dot(own,vec3(.3,.5,.2))*1.1+.12),wet);
 }
 return light;
}
// The matriarch: embers creep along the seams of her plates and her throat lights up from inside.
vec3 hide(vec3 own,out float flesh){
 float cold=max(own.g,own.b);
 flesh=smoothstep(.05,.2,own.r-cold*1.25);
 float eye=smoothstep(.34,.56,own.r)*smoothstep(.2,.36,own.r-cold*1.3);
 float seam=smoothstep(.58,.76,(own.r-own.g)/max(own.r,.01))*smoothstep(.025,.09,own.r);
 float beat=wave(rest*1.4-vec3(0.,clock*1.6,0.))*.35+.75;
 float ember=pow(speck(rest*3.1+vec3(0.,clock*.32,0.)),1.6)*.55+.2;
 float veins=smoothstep(.22,0.,abs(wave(rest*2.6)));
 return vec3(1.5,.16,.035)*flesh*(1.-eye)*(beat*.55+veins*.9)*flare+vec3(2.6,.17,.03)*seam*(1.-eye)*ember+vec3(3.2,.42,.06)*eye*.8;
}
// The runaway god: cold light in his steel, fire under the bone, and one heart that lights both.
vec3 god(vec3 own,vec3 c,float graze){
 float blue=smoothstep(.04,.22,c.b-c.r);
 float red=smoothstep(.06,.24,c.r-max(c.g,c.b)*1.35);
 float half_bone=smoothstep(.4,-.6,rest.z);
 float away=distance(rest,vec3(1.36,10.19,-.16));
 float run=sin(away*.75-clock*3.4)*.5+.5;
 float deep=speck(rest*.75-vec3(0.,clock*.35,0.));
 float ember=red*half_bone*(deep*.75+.1+flare*.4);
 float heart=smoothstep(1.25,.7,away)*smoothstep(.02,.2,max(abs(c.b-c.g),abs(c.r-c.g)));
 vec3 stone=mix(vec3(.25,.75,1.9),vec3(2.8,.42,.12),smoothstep(-.25,.5,flare*.45-rest.z*.25));
 return vec3(.09,.5,1.15)*blue*(.2+.8*(1.-half_bone))*(run*run*.55+.35+flare*.5)+iron(ember)*.8
  +stone*(heart*(flare*1.1+.35)+smoothstep(3.6,.8,away)*.12*(flare*.7+.12))
  +mix(vec3(.16,.24,.36),vec3(.4,.1,.03),half_bone)*graze+own*.03;
}
void fragment(){
 float left=1.;
 if(gone>0.){
  left=swell(bent*.42)*.36+swell(bent*1.5)*.14+.5-(gone*1.12-.06);
  if(left<=0.)discard;
 }
 vec3 own=texture(paint,UV).rgb;
 vec3 skin=texture(orm,UV).rgb;
 // The mesh carries no tangents. The painted relief follows the screen derivatives of the posed surface.
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX);
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 vec3 side=px*uy.y-py*ux.y;
 float area=ux.x*uy.y-ux.y*uy.x;
 vec3 n=normalize(NORMAL);
 side=side*sign(area);
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*sign(area)*sign(dot(cross(px,py),n));
 vec3 bump=texture(bumps,UV).xyz*2.-1.;
 bump.z=sqrt(max(0.,1.-dot(bump.xy,bump.xy)));
 NORMAL=normalize(side*bump.x+across*bump.y+n*bump.z);
 float graze=pow(1.-min(1.,abs(dot(NORMAL,VIEW))),3.);
 float flesh=0.;
 vec3 light;
 // Paint is told apart on a blurred picture. Its grain would glitter.
 vec3 broad=texture(paint,UV,kind==0?3.5:kind==1?1.5:2.).rgb;
 if(kind==0)light=bone(broad);
 else if(kind==1)light=night(own,broad,graze);
 else if(kind==2||kind==6)light=silk(own,graze);
 else if(kind==3)light=hide(own,flesh);
 else if(kind==5)light=dawn(own,broad,graze);
 else if(kind==7){
  vec3 plain;
  light=steel_light(own,rest,pow(graze,.333),clock,plain)*burn+own*.12;
  own=mix(own,plain,min(burn,1.));
 }
 else light=god(own,broad,graze);
 if(burnt>0.){
  // Fire eats outwards from the wound.
  float front=burnt*1.35-distance(bent,wound)/15.+swell(bent*.55)*.1+swell(bent*1.7)*.04;
  float black=smoothstep(0.,.1,front);
  float breath=swell(bent*.5-vec3(0.,clock*.9,0.))*.5+.5;
  light=light*(1.-black)+vec3(2.6,.85,.12)*smoothstep(0.,.05,front)*ebb(.2,.06,front)+vec3(.9,.17,.015)*black*breath*breath*.07;
  own=mix(own,vec3(.012,.01,.01),black);
 }
 // The fire that eats it runs ahead of the hole.
 light+=(kind==2||kind==6?vec3(1.1,.04,.04):vec3(1.9,.6,.08))*ebb(.05,0.,left)*smoothstep(0.,.04,gone);
 ALBEDO=mix(own,own*vec3(1.25,.62,.62),flesh*.7)*tint;
 ROUGHNESS=mix(max(.3,skin.g),.16,flesh*.85);
 METALLIC=skin.b*.4;
 EMISSION=light+vec3(.5,.12,.07)*hurt*(.15+graze);
}
