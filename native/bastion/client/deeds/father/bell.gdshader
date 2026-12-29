// The funeral bell of the last night: bronze gone green, held together by red light in its cracks. It
// gathers out of its
// own shards, and on the toll it breaks into them again. Own numbers: seconds from the toll, heat, how far it has come
// together, height of the ground under it.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
varying vec3 own;
varying flat vec4 now;
varying vec3 torn;
varying float side;
#include "res://sparks.gdshaderinc"
float rnd(float x){return phase_noise(x,91.7,43758.5453);}
mat3 about(vec3 u,float a){
 float c=cos(a),s=sin(a),t=1.-c;
 return mat3(vec3(t*u.x*u.x+c,t*u.x*u.y+s*u.z,t*u.x*u.z-s*u.y),vec3(t*u.x*u.y-s*u.z,t*u.y*u.y+c,t*u.y*u.z+s*u.x),
  vec3(t*u.x*u.z+s*u.y,t*u.y*u.z-s*u.x,t*u.z*u.z+c));
}
void vertex(){
 own=VERTEX;
 now=INSTANCE_CUSTOM;
 torn=COLOR.rgb;
 side=UV.y;
 float id=CUSTOM0.w,a=rnd(id),b=rnd(id+50.),c=rnd(id+90.);
 vec3 mid=(MODEL_MATRIX*vec4(CUSTOM0.xyz,1.)).xyz;
 vec3 arm=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-mid;
 vec3 n=MODEL_NORMAL_MATRIX*NORMAL;
 vec3 way=normalize(vec3(CUSTOM0.x,0.,CUSTOM0.z)+vec3(a-.5,0.,b-.5)*.35);
 vec3 axle=normalize(vec3(way.z,(c-.5)*2.6,-way.x));
 float t=now.x,turn=0.,left=1.;
 if(t>0.){
  // Low shards are driven out, high ones fall in on them. Each lands on its flat side and slides to rest.
  float high=CUSTOM0.y,out_=mix(7.2,3.,high)*(.45+a),lift=mix(3.4,1.6,high)*(.3+1.4*b);
  float drop=max(mid.y-now.w-.16,0.),air=(lift+sqrt(lift*lift+26.*drop))/13.;
  float f=min(t,air),slide=1.-exp(-5.*max(t-air,0.));
  mid.xz+=way.xz*out_*(f+slide*.13);
  float ground=elevation(mid.xz);
  float y=mid.y+lift*f-6.5*f*f;
  float hop=max(t-air,0.);
  y=max(y,ground+.1)+max(0.,.9*hop-6.5*hop*hop)*c;
  turn=(f*(2.5+8.*b)+slide*.5)*(high>.8?.4:1.);
  // They settle askew, their edges in the soil, and go under one by one.
  left=1.-smoothstep(1.55+.6*c,2.25+.6*c,t);
  mid.y=y-(1.-left)*.6;
 }else{
  float g=1.-clamp(now.z*1.7-.7*(1.-CUSTOM0.y)*a-.2*b,0.,1.);
  g*=g;
  vec3 low=vec3(mid.x,now.w,mid.z)+way*(1.+2.6*a);
  mid=mix(mid,low,g)+vec3(way.z,0.,-way.x)*sin(g*3.1416)*1.4;
  turn=-g*(2.+4.*b);
  left=1.-smoothstep(.72,1.,g);
  // Held by nothing but his will, it shivers before it goes.
  mid+=way*sin(TAU*(t*21.+a))*.012*smoothstep(-.7,-.2,t);
 }
 mat3 r=about(axle,turn);
 vec3 at=mid+r*arm*left;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at,1.)).xyz;
 NORMAL=normalize(transpose(MODEL_NORMAL_MATRIX)*(r*n));
}
void fragment(){
 float a=atan(own.x,own.z),y=own.y;
 vec3 p=own*7.;
 float broad=surge(p*.8),fine=surge(p*3.7),grit=swell(p*11.);
 float shell=1.-smoothstep(.1,.4,side),edge=1.-smoothstep(.02,.3,abs(side-.5));
 // Cast bands, and a row of mourners between them that wear has nearly taken.
 float band=0.;
 for(int i=0;i<5;i++){
  float h=float[5](.1,.135,.42,.7,.735)[i];
  band+=ebb(.011,.004,abs(y-h));
 }
 float niche=a*2.2282,cell=abs(fract(niche)-.5),tall=smoothstep(.17,.2,y)*ebb(.39,.36,y);
 float figure=ebb(.3,.22,cell+max(0.,y-.3)*3.4)*tall;
 float head=ebb(.026,.018,length(vec2((fract(niche)-.5)*.72*.36,y-.325)));
 float relief=clamp(band+max(figure*.6*(1.+.4*sin(cell*60.)),head*tall),0.,1.)*shell;
 float green=smoothstep(-.12,.34,broad+fine*.4+.16-relief*.34+ebb(.75,.95,y)*-.1);
 vec3 bronze=mix(vec3(.13,.075,.034),vec3(.3,.18,.075),relief*.7+fine*.25+.2);
 vec3 rust=mix(vec3(.045,.09,.075),vec3(.12,.2,.16),fine*.5+.5);
 ALBEDO=mix(bronze,rust,green*.8)*(1.+grit*.16);
 // Dark runs below the bands.
 ALBEDO*=1.-.4*smoothstep(-.05,.3,surge(vec3(a*9.,y*2.,2.)))*(1.-green);
 // The break itself is raw metal, coarse and dull. It glows only in its flaws.
 ALBEDO=mix(ALBEDO,vec3(.15,.088,.042)*(1.+fine*.7+grit*.5),edge);
 METALLIC=mix(mix(.85,.15,green),.55,edge);
 ROUGHNESS=mix(mix(.42,.85,green),.62,edge)+fine*.08;
 // How near the closest break is, thin here and gaping there.
 float gap=min(torn.x,min(torn.y,torn.z)),gape=.13+.3*max(broad+.12,0.);
 float ember=smoothstep(-.25,.3,surge(own*9.+now.x*.4));
 float flaw=pow(max(1.-abs(surge(own*17.+3.))*9.,0.),2.);
 float crack=(ebb(gape,gape*.35,gap)+ebb(.7,0.,gap)*.1)*(1.-edge)*shell+edge*flaw*(.35+.65*ember);
 float inside=side>.8?1.:0.;
 float glow=(crack*(1.+.3*sin(now.x*23.+own.y*9.))+inside*.03*ember)*now.y;
 EMISSION=mix(vec3(1.5,.03,.02),vec3(3.2,.5,.14),clamp(glow-.55,0.,1.))*glow;
 vec3 n=normalize(FRONT_FACING?NORMAL:-NORMAL);
 float slope=relief*.05+broad*.03;
 vec3 dx=dFdx(VERTEX),dy=dFdy(VERTEX),rx=cross(dy,n),ry=cross(n,dx);
 float det=dot(dx,rx);
 vec3 g=sign(det)*(dFdx(slope)*rx+dFdy(slope)*ry);
 NORMAL=normalize(abs(det)*n-g);
}
