// Returning sword light: thin ellipses tighten and turn upright as they enter the final sword.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 tint;
varying float age;
varying float k;
varying float flare;
vec3 orbit(float t,float du,float a,float b,float c,float d,float e,float id){
 float phase=TAU*a;
 float hang=smoothstep(.914,.98,e);
 float around=phase+t*(6.43+1.83*b)-du*(.436+2.43*b);
 float time=t-.19*du;
 float incoming=1.-smoothstep(-1.536,-1.329,time);
 float wrap=smoothstep(-1.16,-.55,time+.27*(e-.31));
 float narrow=smoothstep(-1.14,-.399,time+.44*(e-.424));
 float r=(1.096+.39*c+.21*d)*(1.-narrow)+.046;
 float angle=.27*sin(around*2.-time+.51*c);
 float tilt=.229+.173*d+.61*wrap*wrap+.111*(e-.51)*sin(phase+2.41*time);
 vec3 q=vec3(cos(around)*r, .279*sin(around)*r+.73*(b-.5)*(.66+wrap),sin(around)*r);
 q.y+=angle*.39-.029*sin(around*3.);
 q.xy=mat2(vec2(cos(tilt),-sin(tilt)),vec2(sin(tilt),cos(tilt)))*q.xy;
 q.x-=.761*incoming+.454*(1.-wrap);
 q.x+=.12*sin(q.y*9.+c*2.74)*b*(1.-wrap);
 q.y+=.43*incoming+.181*(e-.49)+.129*(1.-wrap);
 q.y+=.13*sin(around*3.+a)+.073*d*d+.197*(c-.5)*(1.-wrap);
 vec3 up=vec3((b-.5)*.07,(d-.5)*1.41,.027*cos(around));
 q=mix(q,up,narrow);
 if(hang>.01){
  float delay=smoothstep(-1.23,-.84,time);
  float fall=smoothstep(-.983,-.247,time);
  float arc=du*(1.63+.42*b)+.31*fall;
  float reach=(.719+.91*d)*(.67+.44*delay-.71*fall);
  vec3 plume=vec3(-sin(arc)*reach,.32+.43*sin(arc*1.8)-fall*.59,.17+cos(arc)*.23);
  plume.y+=(c-.52)*.46-.069*du+.084*sin(arc*4.3+a*TAU);
  q=mix(q,plume,delay*hang);
 }
 q.x+=.087*(vl(vec2(du*3.6+time,id))-.5);
 return q;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.223*fx.z;
 float t=fx.y;
 float a=random2(vec2(id,10.32));
 float b=random2(vec2(id,8.61));
 float c=random2(vec2(id,1.66));
 float d=random2(vec2(id,8.14));
 float e=random2(vec2(id,2.46));
 float j=random2(vec2(id,1.46));
 float u=UV.x;
 vec3 p=orbit(t,u,a,b,c,d,e,id);
 vec3 ahead=orbit(t,u-.003,a,b,c,d,e,id);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 dir=normalize((mat3(MODELVIEW_MATRIX)*(ahead-p)).xy+vec2(.00001));
 float scale_by=length(MODEL_MATRIX[0].xyz);
 float head=1.-smoothstep(.0,.083+.07*c,u);
 float v=.00322+.00853*d+.054*head*pow(c,2.);
 at.xy+=scale_by*v*(UV.y-.5)*vec2(-dir.y,dir.x);
 POSITION=PROJECTION_MATRIX*at;
 float entry=smoothstep(-1.601,-1.444,t-.047*j-u*.096);
 entry*=1.+.56*(1.-smoothstep(-1.27,-1.097,t));
 float out_time=1.-smoothstep(-.916,-.311,t+.244*(e-.411)-u*.063);
 float hang=smoothstep(.914,.98,e);
 float drift=1.-smoothstep(-.533,-.119,t+.111*(a-.5)-.071*u);
 out_time=mix(out_time,drift*.771,hang*smoothstep(-1.1,-.81,t));
 k=entry*out_time*(.363+.794*j)*fx.w;
 flare=head*pow(c,2.);
 age=t+id;
 tint=COLOR.rgb;
}
void fragment(){
 float v=UV.x;
 float w=abs(2.*UV.y-1.);
 float grain=cloud(vec2(17.*v-age*4.3,age));
 float white=unit(1.-3.11*w);
 float light=unit(1.-w);
 vec3 amber=vec3(2.71,.362,.009);
 vec3 hot=vec3(3.51,1.023,.094);
 vec3 colour=mix(amber,hot,white*.61+flare*.39);
 ALBEDO=colour*tint*(.457+2.17*flare)*k*light*(.13+2.16*grain*grain);
 ALPHA=windowed(v,.071)*(1.-v*.761);
}
