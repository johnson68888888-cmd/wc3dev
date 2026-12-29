// The air round a hero whose aura runs, marched through the scene: shafts of morning light, smoke lit from the cracks
// under it, a torn storm of fury, blood that hangs over the ground. Bodies and walls stand in it.
// fx: kind, strength, how far the hero is awake, seed. Basis: reach, height.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_front,depth_test_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D behind:hint_depth_texture,filter_nearest,repeat_disable;
uniform float clock;
const int STEPS=26;
varying vec3 spot;
varying flat vec4 fx;
varying flat vec3 foot;
varying flat vec2 size;
void vertex(){
 fx=INSTANCE_CUSTOM;
 foot=MODEL_MATRIX[3].xyz;
 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz));
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
// What a point of the air gives (rgb) and takes (a).
vec4 air(vec3 p,int kind){
 vec2 q=p.xz/size.x;
 float r=length(q),h=clamp(p.y/size.y,0.,1.);
 if(r>=1.)return vec4(0.);
 float round_=square(1.-r*r);
 if(kind==0){
  // All shafts come from one sun, so they lean one way and never turn with him.
  vec2 s=p.xz-p.y*vec2(.42,.2);
  float slow=clock*.07;
  float a=cloud(s*3.1+vec2(slow,-slow*.6)),b=cloud(s*7.3-vec2(slow*1.4,slow)+4.);
  float shaft=smoothstep(.53,.66,a*.7+b*.3);
  float dust_=.55+.9*cloud(p.xy*2.3+p.z+vec2(clock*.1,-clock*.16));
  float low=exp(-h*14.)*.1;
  float k=(shaft*dust_*pow(1.-h,.8)+low)*round_;
  return vec4(vec3(1.5,1.,.46)*k*(.36+.16*fx.z)*smoothstep(.2,.75,r),k*.02);
 }
 if(kind==1){
  float up=clock*.55;
  float n=cloud(p.xz*2.1+vec2(p.y*.8,-p.y*.5)+up*vec2(.12,.2))*.6+cloud(vec2(p.x+p.z*.7,p.y*1.3-up)*3.7+2.)*.4;
  float body=smoothstep(.4+.26*h,.66,n)*round_*(1.-h);
  float heat=exp(-h*(7.-2.5*fx.z));
  vec3 lit=mix(vec3(.05,.034,.028),vec3(2.1,.52,.07),heat*smoothstep(.45,.72,n));
  return vec4(lit*body*2.1,body*1.5);
 }
 if(kind==2){
  float a=atan(q.x,q.y)/TAU;
  float turn=a+log(r+.12)*.32-h*.34+clock*.42;
  // The grain repeats after sixteen, so the storm closes.
  float n=cloud(vec2(turn*32.,p.y*1.7-clock*.9+r*2.))*.62+cloud(vec2(turn*64.,p.y*3.9-clock*1.7))*.38;
  float wall=smoothstep(.16,.42,r)*(1.-smoothstep(.62,.98,r+.22*h));
  float streak=smoothstep(.52,.7,n)*wall*pow(1.-h,1.2);
  float hot=smoothstep(.66,.82,n);
  return vec4(mix(vec3(.62,.03,.012),vec3(2.6,.62,.12),hot)*streak*1.35,streak*.95);
 }
 float a=atan(q.x,q.y)/TAU;
 float turn=a*2.+log(r+.1)*.8+clock*.08;
 float n=cloud(vec2(turn*16.,r*4.+clock*.35+p.y))*.55+cloud(p.xz*2.6+vec2(p.y*1.4-clock*.22,clock*.1))*.45;
 float rise=exp(-h*mix(6.,3.6,fx.z));
 float body=smoothstep(.4,.74,n)*round_*rise;
 vec3 deep=mix(vec3(.3,.006,.012),vec3(.03,.13,.36),fx.z);
 vec3 lit=mix(vec3(1.7,.09,.07),vec3(.3,1.15,2.2),fx.z);
 return vec4(mix(deep,lit,smoothstep(.6,.84,n))*body*1.9,body*1.25);
}
void fragment(){
 vec3 eye=CAMERA_POSITION_WORLD;
 vec3 way=normalize(spot-eye);
 vec3 o=eye-foot;
 vec3 inv=1./way;
 vec3 lo=vec3(-size.x,-.1,-size.x),hi=vec3(size.x,size.y,size.x);
 vec3 t1=(lo-o)*inv,t2=(hi-o)*inv;
 vec3 tn=min(t1,t2),tf=max(t1,t2);
 float a=max(max(tn.x,tn.y),max(tn.z,0.)),b=min(tf.x,min(tf.y,tf.z));
 float d=textureLod(behind,SCREEN_UV,0.).r;
 vec4 there=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,d);
 b=min(b,length(there.xyz/there.w));
 if(b<=a)discard;
 float step_=(b-a)/float(STEPS);
 float jitter=fract(52.9829*fract(dot(FRAGCOORD.xy,vec2(.06711,.00584))));
 int kind=int(fx.x+.5);
 vec3 light=vec3(0.);
 float clear_=1.;
 for(int i=0;i<STEPS;i++){
  float t=a+(float(i)+jitter)*step_;
  vec4 v=air(o+way*t,kind);
  // Thin where it meets a body, or its outline would cut the air.
  float meet=smoothstep(0.,.22,b-t);
  vec3 p=o+way*t;
  float near_=1./(1.+2.6*dot(p.xz,p.xz)/(size.x*.55));
  light+=v.rgb*clear_*step_*meet*(.45+.55*fx.z)*(.55+1.15*near_);
  clear_*=exp(-v.a*step_*meet*1.6);
 }
 ALBEDO=light*fx.y;
 ALPHA=(1.-clear_)*fx.y;
}
