// What stands up off the ground round the hero: slim blades of light, forge fire, torn heat, flames of blood. Every tongue
// lives for a moment and starts again elsewhere; what he walks away from stays behind.
// fx: kind, strength, his way over the ground in metres a second on x and z. Basis: reach, height.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/tongue.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float clock;
varying vec4 flow;
varying flat vec4 fx;
varying vec2 state;
void vertex(){
 fx=INSTANCE_CUSTOM;
 int kind=int(fx.x+.5);
 float of=float(kind);
 vec3 foot=MODEL_MATRIX[3].xyz;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz);
 float id=VERTEX.z,s=UV.x,w=UV.y*2.-1.;
 float r1=dice(vec2(id+.37,of)),r2=dice(vec2(id*1.7+3.1,of+7.));
 float life=(kind==0?1.9:kind==1?.85:kind==2?.6:1.15)*mix(.7,1.4,r1);
 float turn=clock/life+r2*7.;
 float lap=floor(turn),u=turn-lap;
 float c=dice(vec2(id+mod(lap,97.)*.61,1.3)),d=dice(vec2(id+mod(lap,97.)*.37,4.9)),e=dice(vec2(id*2.3+mod(lap,97.)*.83,9.7));
 float angle=TAU*c+(kind==2?u*life*3.4:kind==3?u*life*.7:0.);
 vec3 out_=vec3(sin(angle),0.,cos(angle));
 float far=reach*(kind==0?mix(.84,.97,d):e>.3?mix(.8,.9,d):mix(.3,.75,d));
 float tall=high*mix(.35,1.,e*e)*(e>.3||kind==0?1.:.5);
 vec3 p=foot+out_*far-vec3(fx.z,0.,fx.w)*u*life;
 p.y=textureLod(terrain,p.xz/float(textureSize(terrain,0).x)+.5,0.).r-.03;
 vec3 lean=vec3(0.,1.,0.)+(kind==2?cross(vec3(0.,1.,0.),out_)*.95:kind==3?-out_*.28:vec3(0.));
 p+=lean*s*tall+vec3(0.,u*tall*(kind==0?.7:.25),0.);
 float ripple=clock*(kind==0?1.3:6.+3.*r1)+r2*TAU;
 p.xz+=vec2(sin(4.4*s-ripple),cos(3.7*s-ripple*1.2))*tall*.08*s;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-p);
 vec3 facing=normalize(cross(lean,eye)+vec3(1e-4,0.,0.));
 float half_=tall*(kind==0?.055:.13+.09*r2);
 half_=max(half_,2.5*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=facing*w*half_;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(fx.y<.02?vec3(0.,-900.,0.):p,1.);
 flow=vec4(w*half_*9.+id*5.1,s*tall*2.2-clock*(kind==0?.7:3.4+r1),s,w);
 state=vec2(u,smoothstep(0.,.25,u)*(1.-smoothstep(.6,1.,u))*fx.y);
}
void fragment(){
 int kind=int(fx.x+.5);
 if(kind==0){
  // Not fire: a blade of morning light, soft at every side.
  float k=pow(max(1.-abs(flow.w),0.),1.6)*smoothstep(0.,.18,flow.z)*pow(max(1.-flow.z,0.),1.3)*(.6+.8*cloud(flow.xy));
  ALBEDO=vec3(1.5,1.05,.5)*k*state.y*.3;
  ALPHA=0.;
 }else{
  vec3 t=tongue(flow,state.x,state.y);
  vec3 low=kind==1?vec3(.2,.025,.003):kind==2?vec3(.16,.008,.003):vec3(.07,.0,.004);
  vec3 mid=kind==1?vec3(1.15,.27,.014):kind==2?vec3(1.05,.09,.01):vec3(.62,.012,.02);
  vec3 hot=kind==1?vec3(2.3,1.15,.25):kind==2?vec3(2.2,.66,.1):vec3(1.9,.22,.14);
  vec3 c=mix(mix(low,mid,smoothstep(.02,.5,t.x)),hot,smoothstep(.75,1.35,t.x));
  if(kind==3)c=mix(c,c.gbr*vec3(1.,1.,1.)*vec3(1.,2.6,1.25)+c.r*vec3(0.,.3,.2),clamp((fx.x-3.)/.45,0.,1.));
  ALBEDO=c*t.y*(1.-.7*t.z);
  ALPHA=t.y*(kind==3?.8:.6);
 }
}
