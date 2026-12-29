// Ground the calamities have changed for a while: a hole with loose earth round it, a pool of bile whose blisters rise
// and burst, grooves scraped by five claws. Raw row: x and z, width, turn (grooves), seed, age 0..1.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
// 0 hole, 1 pool, 2 grooves, 3 spilt blood, 4 dusk over a floor.
uniform int kind;
uniform float clock;
varying flat float seed;
varying flat float age;
varying vec2 at;
varying vec2 spot;
void vertex(){
 seed=MODEL_MATRIX[0][2];
 age=INSTANCE_CUSTOM.w;
 at=VERTEX.xz*2.;
 float turn=kind==2?MODEL_MATRIX[0][1]:seed;
 float c=cos(turn),s=sin(turn);
 vec2 q=vec2(MODEL_MATRIX[0][0],MODEL_MATRIX[2][0])+(vec2(c,s)*VERTEX.x+vec2(s,-c)*VERTEX.z)*MODEL_MATRIX[3][0];
 spot=q;
 VERTEX=draped(q,.05,.06,CAMERA_POSITION_WORLD,VIEW_MATRIX);
}
vec4 hole(vec2 p){
 float n=swell(vec3(p*2.2,seed))*.12+swell(vec3(p*6.,seed))*.05;
 float r=length(p)+n;
 float wide=smoothstep(0.,.06,age)*ebb(1.,.75,age);
 float pit=ebb(.5,.36,r/max(wide,.01));
 float spoil=ebb(.95,.5,r)*smoothstep(0.,.05,age)*ebb(1.,.6,age);
 vec3 earth=mix(vec3(.07,.045,.028),vec3(.19,.135,.085),clamp(n*3.+.5,0.,1.));
 float cover=max(spoil*.85,pit);
 return vec4(mix(earth,vec3(.008,.005,.004),pit)*dim(.25)*cover,cover);
}
vec4 pool(vec2 p){
 float n=swell(vec3(p*1.9,seed))*.16+swell(vec3(p*5.,seed))*.06;
 float d=.86*(smoothstep(0.,.05,age)*.5+.5)-(length(p)+n);
 float cover=smoothstep(0.,.05,d-smoothstep(.72,1.,age)*.5);
 float flow=surge(vec3(p*2.4+vec2(0.,clock*.18),seed+clock*.22));
 vec2 cell=p*5.5;
 float own=fract(sin(dot(floor(cell),vec2(12.98,78.2))+seed)*43758.5);
 float life=fract(clock*(own*.7+.6)+own*9.);
 float blister=length(fract(cell)-.5)-life*.34;
 float ring=ebb(.09,0.,abs(blister))*ebb(1.,.7,life)*smoothstep(.35,.6,own);
 vec3 base_ink=mix(vec3(.012,.014,.002),vec3(.085,.078,.01),flow*.5+.5);
 vec3 ink=base_ink+vec3(.2,.18,.04)*ring*.7+vec3(.09,.085,.014)*ebb(.14,0.,d)*.6;
 float scorch=smoothstep(-.16,0.,d)*ebb(1.,.85,age)*.75;
 return vec4(ink*dim(.45)*cover,max(cover*.94,scorch));
}
// Each as deep as it likes, drawn from the far end (+y) to the near one.
vec4 groove(vec2 p){
 float wob=swell(vec3(p.y*1.6,p.x*.8,seed))*.05+swell(vec3(p*7.,seed))*.02;
 float lane=(p.x+wob)/.24;
 float own=clamp(round(lane),-2.,2.);
 float depth=fract(sin(own*12.98+seed)*43758.5)*.55+.45;
 float side=abs(lane-own);
 float drawn=smoothstep(-.06,.02,p.y-(1.-smoothstep(0.,.055,age)*1.86));
 float ends=ebb(.97,.86,p.y+own*.03)*smoothstep(-.98,-.6,p.y);
 float cut=(1.-smoothstep(depth*.12,depth*.3,side))*drawn*ends;
 float lip=ebb(.5,.26,side)*drawn*ends*.75;
 vec3 earth=mix(vec3(.07,.046,.029),vec3(.23,.165,.105),swell(vec3(p*16.,seed))*.5+.5);
 float cover=max(lip,cut)*ebb(1.,.6,age);
 return vec4(mix(earth,vec3(.012,.008,.006),cut*.95)*dim(.25)*cover,cover);
}
vec4 spill(vec2 p){
 // Thrown one way: a drawn out body with fingers, and drops that flew on past it. No two are alike.
 float own=fract(seed*.6180);
 vec2 q=vec2(p.x*(1.15+.9*own),p.y+.22*own);
 float turn=atan(q.y,q.x);
 float fingers=pow(max(swell(vec3(cos(turn)*2.7,sin(turn)*2.7,seed*1.7)),0.),1.5)*.75;
 float edge=surge(vec3(p*2.1,seed))*.42+swell(vec3(p*6.,seed))*.09+fingers;
 float drops=smoothstep(.42,.6,swell(vec3(p*7.3,seed+4.)))*ebb(.98,.6,length(p))*smoothstep(-.3,.6,p.y);
 float left=smoothstep(0.,.12,age)*.62-length(q)+edge-smoothstep(.6,1.,age)*.95;
 left=max(left,drops*.2-smoothstep(.5,.9,age)*.3)*step(length(p),.99);
 float body=smoothstep(0.,.05,left);
 float ripple=swell(vec3(spot*1.4,clock*.4));
 float rim=ebb(.16,.02,left);
 // Thick in the middle and nearly black, thin and red where it runs out; clots in it, and a wet gleam that wanders.
 float clots=surge(vec3(spot*2.3,seed))*.5+.5;
 vec3 ink=mix(vec3(.016,.0004,.0008),vec3(.12,.0025,.004),clamp(rim*.75+clots*.35-.12,0.,1.));
 float wet=smoothstep(.3,.62,swell(vec3(spot*vec2(1.3,3.4),clock*.25)))*smoothstep(.4,.75,clots);
 return vec4((ink+vec3(.15,.05,.052)*wet*(1.-.8*dusk))*body,body*(.96-.3*rim));
}
vec4 gloom(vec2 p){
 float r=length(p)+swell(vec3(p*3.,clock*.5))*.025;
 // The floor of the waltz is a sheet of blood: it breathes in slow rings, and its rim is a lip of it, broken and wet.
 float n=surge(vec3(p*4.,clock*.12))*.5+.5;
 float turn=atan(p.y,p.x);
 float rough=r+(n-.5)*.09;
 float lines=ebb(.012,0.,abs(rough-.93))*.7+ebb(.06,0.,abs(rough-.92))*.14;
 float line=(lines)*(smoothstep(-.3,.4,swell(vec3(sin(turn)*2.4,cos(turn)*2.4,clock*.35)))*.85+.15);
 float wave=sin((r+n*.06)*34.-clock*1.6)*.5+.5;
 float gleam=pow(wave,14.)*smoothstep(.35,.8,n)*ebb(.95,.2,r);
 float a=(ebb(.97,.86,rough)*(.42+.4*n)+line*.3)*age;
 vec3 blood=mix(vec3(.012,.0004,.001),vec3(.07,.0015,.003),n)*a;
 return vec4(blood+(vec3(.6,.02,.03)*line+vec3(.24,.02,.028)*gleam)*age,a);
}
void fragment(){
 vec4 c=kind==0?hole(at):kind==1?pool(at):kind==2?groove(at):kind==3?spill(at):gloom(at);
 if(c.a<.004)discard;
 ALBEDO=c.rgb;
 ALPHA=c.a;
}
