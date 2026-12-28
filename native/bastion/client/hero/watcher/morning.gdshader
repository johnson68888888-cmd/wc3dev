// The light that stands up out of a daybreak. The first strips are lances that leave the bow on every side and fly low over
// the ground; the rest are blades of light that spring up where the front runs, lean outwards and go out.
// fx: age, seconds to the rim, seed, 1 leaves out the lances. Basis: radius, height of the blades.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float lances=34.;
uniform float many=260.;
varying vec4 look;
varying float grain;
varying flat vec3 dye;
float soil(vec2 p){return textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r;}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z,s=UV.x,w=UV.y*2.-1.;
 vec3 foot=MODEL_MATRIX[3].xyz;
 float r=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz);
 float a=random2(vec2(id,fx.z+.3)),b=random2(vec2(id*1.7,fx.z+3.1)),c=random2(vec2(id*2.3,fx.z+7.7));
 float k,half_;
 vec3 p,axis;
 if(id<lances){
  float turn=TAU*(id+.7*a)/lances;
  vec3 way=vec3(sin(turn),0.,cos(turn));
  float speed=r/fx.y*(.85+.4*b);
  float tip=min(fx.x*speed,r*(.75+.25*c));
  float tail=max(0.,tip-r*.34*(1.-smoothstep(fx.y,fx.y*2.1,fx.x)));
  float far=mix(tail,tip,s);
  p=foot+way*far;
  p.y=mix(foot.y+1.5,soil(p.xz)+.35+.5*c,smoothstep(0.,.55,far/r));
  axis=way;
  half_=.05+.05*b;
  k=(tip-tail>.05&&fx.w<.5?1.:0.)*(1.-smoothstep(fx.y*1.2,fx.y*2.1,fx.x))*1.5;
 }else{
  float turn=TAU*a;
  float far=sqrt(mix(.02,1.,b));
  float born=fx.y*(1.-pow(1.-far,1./1.7));
  float t=(fx.x-born)/(.3+.4*c);
  vec3 way=vec3(sin(turn),0.,cos(turn));
  p=foot+way*far*r*.98;
  p.y=soil(p.xz)-.05;
  float grow=1.-pow(1.-clamp(t*2.6,0.,1.),3.);
  float tall=high*(.3+.7*c*c)*grow*(1.1-.35*far);
  axis=normalize(vec3(way.x*.42,1.,way.z*.42));
  p+=axis*tall*s+vec3(0.,max(t,0.)*tall*.35*s,0.);
  half_=tall*(.012+.028*random2(vec2(id,9.)));
  k=(t>0.&&t<1.)?(1.-smoothstep(.25,1.,t)):0.;
 }
 float eye=distance(p,CAMERA_POSITION_WORLD);
 half_=max(half_,1.6*eye/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=normalize(cross(axis,normalize(CAMERA_POSITION_WORLD-p))+vec3(1e-4,0.,0.))*w*half_;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(k<=0.?vec3(0.,-900.,0.):p,1.);
 look=vec4(s,w,k,id<lances?1.:0.);
 grain=id*3.7;
}
void fragment(){
 float s=clamp(look.x,0.,1.),x=clamp(1.-abs(look.y),0.,1.);
 // A lance is brightest at its point, a blade at its root.
 float along=look.w>.5?s*s*(1.-smoothstep(.96,1.,s)):pow(1.-s,1.25)*smoothstep(0.,.07,s);
 float body=pow(x,1.5)*along*(.65+.7*cloud(vec2(grain,s*5.)));
 float core=pow(x,7.)*along;
 float k=look.z;
 ALBEDO=(mix(vec3(1.05,.42,.09),vec3(1.9,1.2,.5),body)*body*1.1+vec3(2.2,1.9,1.4)*core)*k*dye;
 ALPHA=clamp(body*.25*k,0.,.4);
}
