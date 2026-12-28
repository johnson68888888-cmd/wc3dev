// Beams, exhaust jets and pressure fronts: blue at the rim and white only at the heart, so that a stack of them keeps
// its colour. Raw row: foot and width, direction and length (none: flat on the ground), seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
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
 slim=kind==0&&wide>2.&&abs(way.y)<.6?tall/wide:0.;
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
  ALBEDO=(tint.rgb*(sheath*(n*.5+.9)*1.5+coil*.7)+vec3(1.5,1.7,1.9)*core)*life;
  ALPHA=core*life*.55;
 }else if(kind==1){
  float n=surge(vec3(x*1.5+seed,y*2.6-clock*9.,seed));
  float half_=pow(max(1.-y,0.),.75)*smoothstep(-.05,.16,y)*.62+.02;
  float body=1.-abs(x+n*y*.5)/half_-n*y*.6;
  float cover=smoothstep(0.,.34,body)*ebb(1.,.86,y)*(1.-u);
  float heart=smoothstep(.35,.95,body)*ebb(.75,.05,y);
  // Pressure beads down the middle of the stream.
  float beads=(sin(y*34.)*.5+.5)*heart*.5;
  ALBEDO=(mix(tint.rgb*.75,tint.rgb*1.7,smoothstep(.1,.7,body))+vec3(1.5,1.35,1.2)*(heart+beads)*.8)*cover;
  ALPHA=cover*.35;
 }else{
  vec2 p=UV*2.-1.;
  float r=length(p);
  float n=swell(vec3(p/max(r,.0001)*2.6,seed+u));
  float gap=r-.86+n*.07;
  float front=ebb(.07,0.,abs(gap))+smoothstep(-.5,0.,gap)*ebb(.02,0.,gap)*.28*(n*.6+.7);
  ALBEDO=tint.rgb*front*pow(1.-u,1.6);
  ALPHA=0.;
 }
}
