// Beams, exhaust jets and pressure fronts: blue at the rim and white only at the heart, so that a stack of them keeps
// its colour. Raw row: foot and width, direction and length (none: flat on the ground), seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://threads.gdshaderinc"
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
void light_beam(float x,float y,float u,out vec3 color_out,out float opacity_out){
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
 // A slim one is drawn out to a point at both ends, never cut off flat.
 else{
  float ends=mix(.12,1.,smoothstep(0.,.1,y)*ebb(1.,.72,y));
  at/=ends;
  x/=ends;
 }
 float core=ebb(.2,.04,abs(at)/thin);
 float sheath=exp(abs(at)/thin*-3.1);
 float coil=ebb(.16,.02,abs(at-sin(run*.55)*.42*thin))+ebb(.13,.02,abs(at+sin(run*.43+1.7)*.5*thin));
 float life=pow(1.-u,1.3)*smoothstep(0.,.012,y)*ebb(1.,.97,y)*ebb(1.,.8,abs(x));
 if(slim>0.){
  // A great one is a torrent: strands that run along it, twist about a white cord and tear off at its sides.
  float along=y*slim;
  float twist=sin(along*1.25-clock*11.)*.13;
  float n1=cloud(vec2(along*1.1-clock*13.,x*2.2+seed+twist*2.));
  float n2=cloud(vec2(along*2.3-clock*21.,x*6.3+n1*2.4+seed));
  float n3=cloud(vec2(along*3.1-clock*27.,x*17.+n2*3.));
  // Dark lanes between the strands, holes in its sides. White only where strands cross in the middle.
  float body=smoothstep(0.,.32,1.-abs(x)*1.18+(n2-.5)*1.3+(n1-.5)*.6);
  float strand_=filament(n2*.6+n3*.4-.5,12.,2.2);
  float cord=filament(at+twist+(n1-.5)*.9,7.5,2.)*(.12+1.2*n3);
  vec3 hue=tint.rgb/max(max(tint.r,tint.g),max(tint.b,.001));
  vec3 flow=hue*hue*(.05+.6*pow(n1*.5+n2*.5,2.))+mix(hue,vec3(1.),.35)*strand_*1.15+vec3(1.5,1.75,2.)*cord;
  color_out=flow*body*life*min(max(tint.r,max(tint.g,tint.b)),1.5);
  opacity_out=clamp(body*(.62-.3*n2)+cord*.3,0.,1.)*life;
 }else{
  // Threads that cross and part round a hair of light which breaks off. An even rod would be a lamp.
  float g=cloud(vec2(run*.42,x*2.6+seed)),h=cloud(vec2(run*.7,x*8.+g*2.5+seed));
  float hair=filament(h-.5,8.,2.);
  float torn=smoothstep(.28,.62,g*.6+h*.4+.16*(1.-abs(x)));
  float line=filament(at/thin+(g-.5)*.85,9.,2.);
  vec3 heart=mix(tint.rgb*1.5,vec3(1.5,1.7,1.9),.55)*line*(.2+1.1*h)*ebb(.8,.2,abs(x));
  color_out=(tint.rgb*(sheath*(.12+1.9*hair+.3*g)*1.2+coil*h*1.3)*torn+heart)*life;
  opacity_out=(line*.4+sheath*.28*torn)*life;
 }
}
void fragment(){
 float x=UV.x*2.-1.,y=1.-UV.y,u=tint.w;
 if(kind==0){
  light_beam(x,y,u,ALBEDO,ALPHA);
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
