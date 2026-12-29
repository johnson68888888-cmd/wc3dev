// What leaves a fire: sparks on a crooked way up, and thin torn soot that is darkest where it starts.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,
 cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/fire.gdshaderinc"
uniform float thin=1.;
varying vec4 state;
varying vec2 drift;
void vertex(){
 vec3 at=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float reach=MODEL_MATRIX[3][0],high=MODEL_MATRIX[0][1],seed=MODEL_MATRIX[3][1];
 vec2 back=vec2(MODEL_MATRIX[0][2],MODEL_MATRIX[1][2]);
 float kind=MODEL_MATRIX[2][2];
 float power=mix(MODEL_MATRIX[2][1],MODEL_MATRIX[1][1],smoothstep(0.,.45,clock-MODEL_MATRIX[3][2]));
 float id=VERTEX.z;
 float a=dice(vec2(id+.91,seed+2.)),b=dice(vec2(id*1.9,seed+5.));
 bool smoke=id<2.5;
 float turn=clock*(smoke?.24+.1*a:.55+.6*a)+b*9.;
 float lap=floor(turn),u=turn-lap;
 float c=dice(vec2(id+lap*.53,seed+3.)),d=dice(vec2(id+lap*.31,seed+8.)),e=dice(vec2(id+lap*.77,seed+6.));
 float around=TAU*c;
 vec3 p=at+vec3(back.x,0.,back.y)*backtime+vec3(cos(around),0.,sin(around))*reach*sqrt(d)*.9;
 float climb=smoke?high*(.55+u*(1.5+e)):high*(.25+u*(1.+1.9*e));
 if(kind>2.5)climb=high*(.35+u*(kind>3.5?.9:1.1));
 vec2 wind=gale.xy*gale.z;
 p.y+=climb;
 p.xz+=wind*u*u*high*(smoke?1.15:.8);
 float share=step(fract(id*.618+seed*.37)*INSTANCE_CUSTOM.w*thin,1.);
 if(smoke){
  // One cell in three smokes, a tree and a roof always.
  float on;
  if(kind<.5)on=step(dice(vec2(seed,id+31.)),.3);
  else if(kind<1.5||kind>3.5)on=step(id,.5)*.5;
  else on=kind>2.5?step(id,.5)*.6:step(id,1.5)*.7;
  float size=clamp(high*(.34+.3*e),.22,1.05)*(.6+1.3*u);
  p+=(INV_VIEW_MATRIX[0].xyz*VERTEX.x+INV_VIEW_MATRIX[1].xyz*VERTEX.y)*2.*size;
  state=vec4(0.,u,power*on*share*smoothstep(0.,.22,u)*(1.-smoothstep(.45,1.,u)),e);
 }else{
  float bend=sin(u*9.+around)*.12+sin(u*17.+b*20.)*.05;
  p.xz+=vec2(cos(around*2.),sin(around*2.))*bend*(.4+high*.3);
  vec3 way=normalize(vec3(wind.x*u+cos(u*9.+around)*.35,1.,wind.y*u+sin(u*9.+around)*.35));
  vec3 side=normalize(cross(way,CAMERA_POSITION_WORLD-p));
  float px=2.*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y);
  float size=max(.008+.013*d*d,px*.85);
  p+=side*VERTEX.x*2.*size+way*VERTEX.y*2.*size*(1.6+3.*e);
  float blink=.55+.45*sin(clock*23.+id*7.+seed);
  state=vec4(1.,u,power*share*step(c,.62)*smoothstep(0.,.06,u)*pow(1.-u,1.4)*blink,e);
 }
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(state.z>.004?p:vec3(0.,-900.,0.),1.);
 drift=vec2(seed*2.7+id*9.+lap*3.1,clock*.35);
}
void fragment(){
 vec2 q=UV*2.-1.;
 float r=length(q);
 if(state.x>.5){
  ALBEDO=mix(vec3(4.2,1.7,.34),vec3(2.4,.34,.03),state.y)*state.z*max(0.,1.-r*r);
  ALPHA=0.;
 }else{
  vec2 at=q*2.1+drift.x+vec2(0.,drift.y);
  float n=cloud(at),m=cloud(at*2.6+n*2.);
  float body=smoothstep(.12,.75,1.-r*1.05+(n-.5)*1.25+(m-.5)*.5)*(1.-smoothstep(.7,1.,r));
  float cover=body*state.z*.42;
  ALBEDO=(vec3(.05,.043,.04)*(.55+m)*mix(1.,.4,dusk)+vec3(.3,.045,.006)*pow(1.-state.y,5.)*body)*cover;
  ALPHA=cover;
 }
}
