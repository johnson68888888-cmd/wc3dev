// A continuous curve for each flying blade and the thread of light left by its edge.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform float duration;
uniform bool warm=false;
uniform sampler2D terrain:filter_linear,repeat_disable;
varying float intensity;
varying float trail;
varying vec3 dye;
varying float sparkle;
varying float phase;
vec3 curve(vec3 a,vec3 b,vec3 c,vec3 d,float t){
 vec3 p=mix(a,b,t);
 vec3 q=mix(b,c,t);
 vec3 r=mix(c,d,t);
 return mix(mix(p,q,t),mix(q,r,t),t);
}
vec3 path(float u,vec3 target,vec3 spread,float seed,float narrow){
 float t=unit(u);
 vec3 bend=vec3(1.749,1.52,.06);
 vec3 high=vec3(-3.37,2.31,-.21);
 vec3 p;
 if(t<.29){
  float a=t/.29*PI;
  p=bend+vec3(1.32*sin(a),.89*(1.+cos(a)),.47*sin(a));
 }else if(t<.646){
  p=curve(bend,vec3(-.06,1.061,-.29),vec3(-4.31,4.13,-.73),high,(t-.29)/.356);
 }else{
  p=curve(high,vec3(-3.21,1.31,-.33),vec3(-.71,.92+1.43*(seed-.36),-.17),target,(t-.646)/.354);
 }
 float swirl=t*7.31+seed*TAU;
 float orbit=1.-smoothstep(.637,1.,t);
 vec3 sway=spread+vec3(sin(swirl),cos(swirl),sin(swirl*.7))*.46;
 p+=sway*orbit;
 // A looser bank peels away on the approach and pitches into the leading stream.
 float bank=smoothstep(.598,.937,seed)*smoothstep(.21,.43,t)*(1.-smoothstep(.68,.91,t));
 p.x+=bank*(3.31+1.33*sin(4.31*t));
 p.y+=bank*(.43+.53*cos(6.28*t));
 p.x+=.401*bank*sin(2.24+t*3.82+4.1*seed);
 // A shorter, steeper stream crosses the left-hand vortex without changing the impact point.
 if(narrow>.01){
  float fall=unit((t-.519)/.481);
  vec3 root=vec3(-3.691,3.984,-.71)+spread*.74;
  vec3 high_edge=vec3(-2.21,1.61+.613*seed,-.31)+spread*.61;
  vec3 low_edge=vec3(-.237,.781,.06)+spread*.31;
  vec3 dive=curve(root,high_edge,low_edge,target,fall);
  dive+=vec3(cos(swirl),sin(swirl),cos(3.7*swirl))*.091*orbit;
  p=mix(p,dive,narrow*smoothstep(.34,.579,t));
 }
 p.y=max(p.y,target.y+.91*pow(unit(1.-t),.77));
 return p;
}
float glint(float t,float u,float b,bool shaft,bool hero){
 float k=smoothstep(-.77,-.57,t)*(1.29-.59*smoothstep(.41,.641,t));
 k*=1.+.44*smoothstep(1.13,1.41,t);
 float lead=1.-smoothstep(.482,.621,t);
 float peel=smoothstep(.344,.62,t)*(1.-smoothstep(.639,.738,t));
 float front=smoothstep(.54,.742,u)*(1.-smoothstep(.891,.99,u));
 float entry=smoothstep(-.13,.09,t);
 float stream=front*(2.14-1.601*entry);
 k*=mix(1.,mix(.481,.86,entry)+stream,lead);
 k*=1.-lead*.29*smoothstep(.813,.973,u);
 k*=1.+lead*.778*(1.-smoothstep(.569,.761,u))*smoothstep(.07,.18,t+.13);
 float mid=smoothstep(.53,.741,t)*(1.-smoothstep(1.36,1.56,t));
 k*=1.+mid*(1.253*(1.-smoothstep(.853,.962,u))-.547);
 if(shaft)k*=.713+.213*sqrt(b);
 k*=mix(1.-.178*lead,1.+.117*lead,smoothstep(.0,.54,1.-u));
 k*=1.-.197*(1.-smoothstep(.09,.34,t));
 if(!shaft)k*=1.+.82*peel*(1.-smoothstep(.68,.965,u));
 if(hero)k*=1.+.839*mid;
 k*=1.-.201*lead*smoothstep(.327,.486,t);
 return k;
}
vec3 edge_at(vec3 right,vec3 up,vec3 dir,float t,float id,bool hero,float x,float w){
 float angle=(hero?.54:1.32)*sin(t*7.14+id);
 vec3 edge=right*cos(angle)+up*sin(angle);
 float width=mix(.0,.053,smoothstep(.0,.19,x));
 width*=1.-.73*smoothstep(.61,.77,x);
 width+=.134*(1.-smoothstep(.012,.042,abs(x-.746)));
 width+=.027*(1.-smoothstep(.0,.047,abs(x-.945)));
 float sweep=pow(unit(1.-abs(x-.746)*23.),2.)*w*w;
 return -dir*(x-.071*sweep)+edge*width*w+up*(1.-abs(w))*.011;
}
vec3 frame_at(vec3 goal,vec3 spread,float u,float j,float narrow,vec3 camera,
 out vec3 dir,out vec3 right,out vec3 up){
 vec3 p=path(u,goal,spread,j,narrow);
 vec3 prev=path(u-.0024,goal,spread,j,narrow);
 dir=normalize(path(u+.0024,goal,spread,j,narrow)-prev+vec3(.00001));
 vec3 eye=normalize(camera-p);
 right=normalize(cross(eye,dir)+vec3(.000001));
 up=normalize(cross(dir,right));
 return p;
}
float arrival(float blade,float t,float a,float d,float g,out bool hero,out bool shaft){
 hero=blade<19.;
 shaft=blade>=19.&&blade<98.;
 float time=blade<1.?.0:duration*a;
 if(hero && blade>.5)time=.73+(duration-.73)*a;
 if(shaft)time=.113+.627*a;
 float span=1.33+.837*d;
 float f=1.+(t-time)/span;
 // Slowly advancing blades at the edges stay visible while the leading bank arrives.
 if(g>.81&&!hero)f=1.+(t-time)/(span*.817);
 return f;
}
vec3 landing(float b,float c,float g,bool hero,mat4 transform){
 float rad=.041+.419*b*b;
 vec3 goal=vec3(sin(TAU*c)*rad,.0,cos(TAU*c)*rad);
 if(hero)goal.xz=vec2(.357*(c-.63),-.94+.604*g);
 vec2 xz=(transform*vec4(goal,1.)).xz;
 goal.y=(textureLod(terrain,xz/float(textureSize(terrain,0).x)+.5,0.).r-transform[3].y)/length(transform[0].xyz);
 return goal;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.81;
 float a=random2(vec2(id,13.17));
 float b=random2(vec2(id,8.61));
 float c=random2(vec2(id,4.61));
 float d=random2(vec2(id,8.14));
 float e=random2(vec2(id,5.41));
 float g=random2(vec2(id,33.18));
 float j=random2(vec2(id,7.94));
 float t=fx.y;
 bool hero;
 bool shaft;
 float f=arrival(VERTEX.z,t,a,d,g,hero,shaft);
 float narrow=shaft?.941:.0;
 vec3 goal=landing(b,c,g,hero,MODEL_MATRIX);
 vec3 spread=vec3((d-.5)*1.74,(e-.5)*1.39,(g-.5)*2.91);
 float x=UV.x;
 float w=2.*UV.y-1.;
 bool tail=fx.x>.5;
 float u=tail?f-x*(.044+.117*j):f;
 float weight=smoothstep(.0,.051,u)*(1.-smoothstep(.987,1.02,u));
 float k=glint(t,u,b,shaft,hero);
 float scale_by=(hero?.598+.34*j:.139+.252*pow(b,2.)+.082*e)*sqrt(fx.w);
 if(shaft)scale_by*=1.08+.334*c;
 float ray=(.0068+.0192*c)*sqrt(fx.w);
 ray*=1.+.22*(1.-smoothstep(.429,.61,t));
 if(f<.0||f>1.226){
  POSITION=vec4(2.,2.,2.,1.);
 }else{
  u=unit(u);
  vec3 dir;
  vec3 right;
  vec3 up;
  vec3 camera=(inverse(MODEL_MATRIX)*vec4(CAMERA_POSITION_WORLD,1.)).xyz;
  vec3 p=frame_at(goal,spread,u,j,narrow,camera,dir,right,up);
  if(tail){
   p+=right*(ray*(.43+.68*j)*w+.043*x*(vl(vec2(x*3.61+t*2.,id))-.5));
   p+=up*(.047*x*(vl(vec2(id,x*3.61+t*2.))-.5));
  }else{
   p+=edge_at(right,up,dir,t,id,hero,x,w)*scale_by;
  }
  POSITION=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(p,1.);
 }
 dye=COLOR.rgb;
 trail=fx.x;
 sparkle=.32+1.25*pow(g,2.7);
 intensity=weight*k*(.54+.649*b)*fx.w;
 phase=d*41.+3.*t;
}
void fragment(){
 float w=abs(UV.y*2.-1.);
 float x=UV.x;
 float n=vl(vec2(8.7*x-phase,3.*UV.y+phase));
 vec3 col;
 if(trail>.5){
  float light=pow(unit(1.-w),4.)*(.46+sparkle*.87);
  float strand=pow(ridges(vec2(x*4.+phase,UV.y*2.34)),6.);
  col=vec3(.041,.329,1.41)*(.91*light+.48*strand+.14*n)*(1.-w*w);
  col*=square(1.-x)*(.066+2.07*n*n)*(.36+.76*strand);
 }else{
  float bevel=pow(unit(1.-abs(w-.84)),11.);
  float spine=pow(unit(1.-w),4.);
  float point=1.-smoothstep(.0,.31,x);
  float guard=unit(1.-abs(x-.756)*14.);
  col=mix(vec3(.008,.059,.386),vec3(.577,1.37,3.617),unit(spine+.58*bevel+.32*guard+.61*point));
  float etch=pow(unit(1.-abs(w-.41)*4.),3.);
  col*=sparkle*(.63+1.11*n)*(.56+.44*step(.25,x));
  float plane=smoothstep(.0,.057,UV.y)*(1.-smoothstep(.31,.49,UV.y));
  col*=1.-.56*plane;
  col+=vec3(.051,.317,1.64)*etch*unit(.77-x);
  col+=vec3(.561,1.18,2.76)*pow(guard,4.)*(.33+.66*n);
  col+=vec3(.21,.48,1.21)*smoothstep(.927,.95,x)*pow(unit(1.-w),3.);
 }
 if(warm)col=col.zyx;
 ALBEDO=col*dye*intensity;
 ALPHA=1.;
}
