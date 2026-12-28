// Beams, exhaust jets and pressure fronts: blue at the rim and white only at the heart, so that a stack of them keeps
// its colour. Raw row: foot and width, direction and length (none: flat on the ground), seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://fire/tongue.gdshaderinc"
// 0 a beam, 1 a jet, 2 a front.
uniform int kind;
uniform float clock;
varying flat vec4 tint;
varying flat float seed;
// How many times its width a broad level beam is long, 0 for all others.
varying flat float slim;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 float wide=MODEL_MATRIX[3][0],tall=MODEL_MATRIX[3][1];
 seed=MODEL_MATRIX[0][2];
 tint=INSTANCE_CUSTOM;
 slim=kind==0&&wide>1.3&&abs(way.y)<.8&&tall>wide?tall/wide:0.;
 vec3 at;
 if(kind==2)at=p+vec3(VERTEX.x,0.,VERTEX.y)*wide;
 else at=p+normalize(cross(way,CAMERA_POSITION_WORLD-p))*VERTEX.x*wide+way*(VERTEX.y+.5)*tall;
 VERTEX=(VIEW_MATRIX*vec4(at,1.)).xyz;
}
void fragment(){
 float x=UV.x*2.-1.,y=1.-UV.y,u=tint.w;
 if(kind==0){
  float run=y*17.-clock*26.;
  float n=swell(vec3(run*.5,x*1.6,seed));
  float at=x+swell(vec3(run*.22,seed+7.,clock*3.))*.12*(u+.3);
  float thin=max(1.-u*u,.02);
  // A broad one opens out of its mouth in a curve.
  if(slim>0.){
   float open=clamp(y*slim/.8,0.,1.);
   float mouth=mix(.16,1.,sqrt(open*(2.-open)));
   at/=mouth;
   x/=mouth;
  }
  float core=ebb(.2,.04,abs(at)/thin);
  float sheath=exp(abs(at)/thin*-3.1);
  float coil=ebb(.16,.02,abs(at-sin(run*.55)*.42*thin))+ebb(.13,.02,abs(at+sin(run*.43+1.7)*.5*thin));
  float life=pow(1.-u,1.3)*smoothstep(0.,.012,y)*ebb(1.,.97,y)*ebb(1.,.8,abs(x));
  if(slim>0.){
   // A great one is a torrent: strands that run along it, twist about a white cord and tear off at its sides.
   float along=y*slim;
   vec3 q=vec3(along*1.5-clock*17.,x*3.4+sin(along*1.7-clock*9.)*.5,seed);
   float strand=surge(q*vec3(.55,1.,1.));
   float hair=surge(q*vec3(1.1,2.6,1.)+4.);
   float body=1.-abs(x)*1.25+strand*.75;
   float rope=abs(at-sin(along*1.25-clock*11.)*.13-strand*.22);
   float cord=ebb(.16,.02,rope)*(.65+.7*hair);
   float mass=smoothstep(.1,.95,body);
   float vein=pow(max(.5+hair*1.1,0.),3.);
   vec3 flow=tint.rgb*(.12+.55*mass+1.15*vein*mass)*mass+vec3(.55,.75,1.1)*vein*smoothstep(.55,1.2,body)*.8;
   ALBEDO=(flow+vec3(1.5,1.75,2.)*cord)*life;
   ALPHA=clamp(mass*.55+cord*.4,0.,1.)*life;
  }else{
   ALBEDO=(tint.rgb*(sheath*(n*.5+.9)*1.5+coil*.7)+vec3(1.5,1.7,1.9)*core)*life;
   ALPHA=core*life*.55;
  }
 }else if(kind==1){
  // Three tongues in one stream, each tearing off by itself.
  float left=0.,heat=0.;
  for(int i=0;i<3;i++){
   float f=float(i),r=dice(vec2(seed*1.3+f,f+2.7));
   float sway=swell(vec3(y*1.8-clock*3.4,seed+f*5.,1.))*.45*y;
   float w=(x-(f-1.)*.3*(1.-.6*y)-sway)/mix(.62,.42,y);
   float s=y/mix(.62,1.,r);
   if(abs(w)>=1.||s>=1.)continue;
   vec3 t=tongue(vec4(w*1.3+seed*3.7+f*5.1,y*2.4-clock*(4.6+r),s,w),.45,1.);
   float cover=t.y*(1.-t.z);
   heat=mix(heat,t.x,cover);
   left+=(1.-left)*cover;
  }
  // It thins out at the root too, never a cut line.
  float cover=left*smoothstep(-.02,.1,y)*(1.-u);
  vec3 c=mix(tint.rgb*.3,tint.rgb*1.15,smoothstep(.05,.6,heat));
  ALBEDO=mix(c,tint.rgb*1.7+.12,smoothstep(.8,1.4,heat))*cover;
  ALPHA=cover*.6;
 }else{
  vec2 p=UV*2.-1.;
  float r=length(p);
  float n=swell(vec3(p/max(r,.0001)*2.6,seed+u));
  float gap=r-.86+n*.07;
  // Air driven outwards: torn into gusts with streaks behind them, never a closed hoop.
  vec2 way=p/max(r,.0001);
  float gust=smoothstep(-.12,.5,swell(vec3(way*1.9,seed*1.7))+.45*swell(vec3(way*5.3,seed+u*2.)));
  float streak=pow(max(.5+.75*swell(vec3(way*13.,r*5.-u*3.+seed)+swell(vec3(p*7.,seed))*.6),0.),2.5);
  float front=ebb(.045,0.,abs(gap))*.55*(.35+streak)+pow(smoothstep(-.3,0.,gap),2.)*ebb(.02,0.,gap)*streak*.5;
  ALBEDO=tint.rgb*front*gust*pow(1.-u,1.6);
  ALPHA=0.;
 }
}
