// The light of the arcane court on cards, value for value as in the web game: glints, the mouths of its
// rifts, frost and
// cracks on the ground, tongues of fire, low beds of it, columns of rising heat. Raw row: place and width, direction
// and length, seed. Without a direction a card stands and leans into view.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
uniform float clock;
#include "res://deeds/heaven.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
// 0 glint, 1 gate, 2 rime, 3 crack, 4 flame, 5 hearth, 6 plume.
uniform int kind;
varying flat vec4 tint;
varying flat float seed;
varying flat float metres;
varying vec3 spot;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 float wide=MODEL_MATRIX[3][0],tall=MODEL_MATRIX[3][1];
 seed=MODEL_MATRIX[0][2];
 metres=tall;
 tint=INSTANCE_CUSTOM;
 vec3 up=INV_VIEW_MATRIX[1].xyz;
 if(kind==0)spot=p+(INV_VIEW_MATRIX[0].xyz*VERTEX.x+up*VERTEX.y)*wide;
 else if(kind==2){
  float c=cos(seed),s=sin(seed);
  spot=p+(vec3(c,0.,s)*VERTEX.x+vec3(s,0.,-c)*VERTEX.y)*wide;
 }else{
  if(dot(way,way)<.5)way=normalize(vec3(0.,1.,0.)+up*(kind==1?.12:kind==6?.5:.42));
  spot=p+normalize(cross(way,CAMERA_POSITION_WORLD-p))*VERTEX.x*wide+way*(VERTEX.y+.5)*tall;
 }
 VERTEX=(VIEW_MATRIX*vec4(spot,1.)).xyz;
}
vec4 glint(vec2 p){
 float d=length(p);
 float ray=max(exp(abs(p.x)*-5.)*exp(abs(p.y)*-70.),exp(abs(p.y)*-5.)*exp(abs(p.x)*-70.));
 vec3 light=tint.rgb*(ray*1.5+exp(d*-7.)*.55)+mix(tint.rgb,vec3(1.6),.7)*exp(d*-26.)*2.4;
 return vec4(light*ebb(1.,.55,d)*tint.w,0.);
}
vec4 gate(vec2 uv,vec3 eye){
 vec2 p=(uv*2.-1.)*vec2(1.25,1.12);
 float open=tint.w,pale_=tint.x;
 vec2 dir=p/max(length(p),.0001);
 float n=swell(vec3(dir*1.9,clock*.9+seed));
 float fine=swell(vec3(dir*6.5,clock*1.7+seed));
 vec2 q=p/vec2(max(open*open*(3.-open*2.),.02),max(smoothstep(0.,.45,open),.02));
 // Not an oval but a tear: it narrows to a slit at both ends, and its lips are ragged.
 float hair=swell(vec3(dir*17.,clock*.6+seed));
 q.x*=1.+1.5*q.y*q.y;
 float d=length(q)+n*.17+fine*.09+hair*.035;
 float inside=ebb(.93,.88,d);
 float turn=atan(p.y,p.x);
 float swirl=surge(vec3(q*(d*1.6+1.),sin(turn+clock*.6)*.6));
 vec3 dark=heaven(uv*vec2(3.,5.)+eye.xy*3.2,eye.xy*.4)*.75;
 vec3 pale=mix(vec3(.2,.23,.34),vec3(.74,.7,.62),smoothstep(-.45,.6,swirl))*(.9-.4*dusk)+vec3(.34,.33,.3)*ebb(.6,0.,d);
 // Its light is a thread that breaks off and wanders round, with a breath of colour outside.
 float lit=smoothstep(-.25,.7,swell(vec3(dir*3.1,clock*1.3-seed))+fine*.5);
 float rim=ebb(.045,0.,abs(d-.92))*(.2+1.1*lit)+ebb(.02,0.,abs(d-1.03-n*.12))*lit*.5;
 float halo=exp(max(d-.92,0.)*-11.)*ebb(1.3,1.,d)*(.12+.4*lit);
 vec3 hot=mix(vec3(.75,.5,1.7),vec3(1.15,1.,.7),pale_);
 vec3 light=mix(dark,pale,pale_)*inside+hot*(rim*1.5+halo*(1.-inside)*.5);
 // The card's own edge never shows.
 vec2 off=abs(uv*2.-1.);
 return vec4(light,min(inside*.97+rim*.4,1.))*smoothstep(0.,.08,open)*ebb(1.,.9,max(off.x,off.y));
}
vec4 rime(vec2 p,vec2 screen){
 vec2 w=spot.xz;
 float d=length(p),grown=tint.x,thaw=tint.w;
 float claw=swell(vec3(p/max(d,.0001)*3.4,seed))*.2+swell(vec3(w*1.7,3.))*.1;
 float gap=d+claw-grown*.82;
 float cover=ebb(.02,-.1,gap);
 // Clear ice over the ground: it bends what lies under it, is dark where it is deep, and frost has bloomed on it in
 // patches. The breaks in it are hairs, and their light side lies beside a shadow.
 float n=cloud(w*.9+seed),m=cloud(w*3.1+n*2.),k=cloud(w*9.7+m*2.4);
 vec2 bent=w+(vec2(n,m)-.5)*.5;
 float seam=ebb(.022,0.,border(bent*.72)),under=ebb(.05,.01,border(bent*.72+vec2(.05,.035)));
 float small=ebb(.018,0.,border(bent*2.3+seed))*smoothstep(.45,.7,n);
 float bloom=smoothstep(.47,.72,m*.6+k*.4)*smoothstep(.36,.66,n);
 float left=smoothstep(thaw-.12,thaw+.12,swell(vec3(w*.9,9.))*.3+.62-d*.35);
 float on=cover*left;
 vec3 seen=texture(back,screen+(vec2(m,k)-.5)*.02).rgb;
 vec3 ice=seen*vec3(.34,.62,.82)+vec3(.006,.03,.055)+vec3(.4,.55,.68)*bloom*(.35+.65*k)*(1.-.6*dusk);
 ice+=(vec3(.75,1.05,1.35)*(seam*.8+small*.35)+vec3(.5,.75,1.)*filament(m-.6,16.,3.)*.35)*(1.-.4*dusk);
 ice*=1.-.55*under*(1.-seam);
 float edge=ebb(.12,0.,abs(gap+.06))*ebb(1.,.85,grown);
 return vec4(ice*on*.92+vec3(.5,.95,1.6)*edge*(.15+.7*k),on*.92);
}
vec4 crack(float x,float y){
 // Measured in metres: a long one wanders as often as a short one, opens and closes, and throws off hairs.
 float m=y*metres,hold=smoothstep(0.,.8,min(y,1.-y)*metres),k=tint.w;
 float jag=(swell(vec3(m*.55,seed,1.))*.42+swell(vec3(m*1.7,seed,2.))*.2+swell(vec3(m*4.9,seed,5.))*.07)*hold;
 float off=abs(x-jag);
 float half_=max(.075+.085*swell(vec3(m*1.3,seed,4.)),.012)*mix(.4,1.,hold);
 float hairs=filament(swell(vec3(x*2.6+m*.8,m*1.5-x*1.4,seed)),9.,3.)*ebb(.75,.1,off)*hold;
 float lip=max(1.-smoothstep(half_,half_+.05,off),hairs*.5);
 float deep=1.-smoothstep(0.,half_,off);
 float flow=surge(vec3(x*4.,m*1.1-clock*.6,seed))*.6+.5;
 float halo=exp(max(off-half_,0.)*-7.)*ebb(1.,.6,abs(x));
 // Only a strong light is white at heart.
 vec3 heart=mix(tint.rgb*.7,vec3(1.5,1.35,1.1),smoothstep(1.,1.8,max(tint.r,max(tint.g,tint.b))));
 vec3 light=(tint.rgb*(deep*flow*1.7+halo*.16+hairs*.5)+heart*deep*deep*deep*flow*k)*k;
 return vec4(light,lip*.8*smoothstep(0.,.12,k));
}
// A tongue leans and tears along its length. Two scales climb at different speeds so that no outline repeats.
vec4 flame(float x,float y){
 float heat=tint.w,rise=y*2.3-clock*2.5;
 float sway=surge(vec3(x*.8+seed,rise*.75,seed+clock*.3));
 float side=x+sway*(y*1.05+.1);
 float fine=swell(vec3(side*3.1+seed,rise*2.1,seed-clock*.7));
 float half_=pow(max(1.-y,0.),.72)*.6*smoothstep(-.14,.2,y)+.015;
 float body=1.-abs(side)/half_-(fine*(y*.62+.16)+sway*.36+y*y*.34);
 float cover=smoothstep(0.,.3,body)*smoothstep(0.,.16,1.-abs(x))*ebb(1.,.86,y);
 float k=body*.6+heat*.42-y*.5+fine*.1+.12;
 float foot=smoothstep(0.,.2,y-x*x*.16);
 return vec4(blaze(k)*cover*foot*1.25,cover*foot*.58);
}
vec4 hearth(float x,float y){
 float lick=surge(vec3(x*1.5+seed,y*.7-clock*1.5,seed-clock*.45));
 float fine=swell(vec3(x*4.6+seed+lick,y*2.6-clock*3.6,seed));
 float crown=max(1.-x*x,0.)*(lick*.95+.52);
 float foot=smoothstep(.02,.34,y-x*x*.3+fine*.07);
 float body=crown-y+fine*(y*.3+.05);
 float cover=smoothstep(0.,.26,body)*foot*ebb(1.,.85,y);
 return vec4(blaze(body*.95+tint.w*.4+fine*.12+.1)*cover*1.1,cover*.5);
}
vec4 plume(float x,float y){
 float u=tint.w;
 float n=surge(vec3(x*1.5+seed,y*1.1-clock*1.5,seed));
 float body=smoothstep(.02,.5,1.-abs(x+n*.4)/(y*.5+.36)+n*.75);
 float a=body*ebb(1.,.35,y+n*.2)*smoothstep(0.,.12,y)*ebb(1.,.5,u)*.7;
 vec3 ember=blaze(n*.5+.5-y*.8)*ebb(.5,0.,u)*.5;
 return vec4((vec3(.15,.112,.085)*(n*.6+.7)*dim(.34)+ember)*a,a);
}
void fragment(){
 vec2 uv=vec2(UV.x,1.-UV.y);
 float x=uv.x*2.-1.;
 vec4 c;
 if(kind==0)c=glint(uv*2.-1.);
 else if(kind==1)c=gate(uv,normalize(spot-CAMERA_POSITION_WORLD));
 else if(kind==2)c=rime(uv*2.-1.,SCREEN_UV);
 else if(kind==3)c=crack(x,uv.y);
 else if(kind==4)c=flame(x,uv.y);
 else if(kind==5)c=hearth(x,uv.y);
 else c=plume(x,uv.y);
 ALBEDO=c.rgb;
 ALPHA=clamp(c.a,0.,1.);
}
