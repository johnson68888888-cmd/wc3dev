// Successive gusts carry low banks of frost or torn tongues of flame out along the perimeter.
shader_type spatial;
render_mode cull_disabled,blend_premul_alpha,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 wind;
varying vec4 air;
varying vec3 dye;
void vertex(){
 float id=VERTEX.z;
 vec4 fx=INSTANCE_CUSTOM;
 float hot=step(2.5,fx.x);
 float a=random2(vec2(id,fx.z+.19));
 float b=random2(vec2(id,fx.z+2.79));
 float c=random2(vec2(id,fx.z+9.41));
 float u=UV.x;
 float v=UV.y*2.-1.;
 float time=fx.y*(.431+.319*hot);
 float cycle=fract(time*(.661+.59*a)+b);
 float lane=step(.491,b);
 float ribbon=step(.784,c);
 float blade=sin(PI*u);
 float theta=2.39996*id+time*(.761+.614*lane)+.381*b+1.124*hot;
 theta+=u*(.466+1.132*a+.147*ribbon)*(.79+.377*cycle);
 float flutter=sin(5.13*theta-3.8*time+c*TAU)+.48*sin(9.34*theta+5.29*time+b*TAU);
 float gust=sin(2.61*theta-2.41*time+c*TAU)+.47*cos(6.31*theta+6.21*time);
 float radius=.697+.091*lane+.081*cycle+.072*u+.043*gust+.031*flutter;
 vec2 radial=vec2(sin(theta),cos(theta));
 float width=(.031+.056*b+.031*hot)*blade*(1.-.761*ribbon);
 float drift=(.067+.163*a+.071*hot)*(.53+.36*cycle)*(.687+.216*gust);
 float pulse=sin(theta*3.-1.117*time);
 float crest=.5+.5*pulse;
 float ice=.031+.163*pow(crest,3.)+.021*c;
 float blaze=.136+.084*c+.128*b;
 float ridge=mix(ice,blaze,hot);
 radius+=.053*(1.-hot)*pulse;
 drift*=.641+.359*hot;
 width*=.861+.139*hot;
 float lift=.017+ridge*c*blade+drift*u+.036*flutter*blade;
 float spread=width*(.839+.261*flutter);
 vec2 where=MODEL_MATRIX[3].xz+radial*max(.586,radius+width*v*.49)*MODEL_MATRIX[0].x;
 float height=terrain_at(where)+MODEL_MATRIX[0].x*(lift+spread*v);
 VERTEX=vec3(where.x,height,where.y);
 MODELVIEW_MATRIX=VIEW_MATRIX;
 wind=vec4(time,a,b,c);
 air=vec4(hot,ribbon,windowed(cycle,.347)*fx.w,theta);
 dye=COLOR.rgb;
}
void fragment(){
 float u=UV.x;
 float v=UV.y*2.-1.;
 float x=abs(v);
 float time=wind.x;
 vec2 p=vec2(u*4.72+wind.y*21.39-time*3.14,v*.69+air.w*.41+wind.w*23.11);
 float n=surf(p+.747*cloud(p*.521));
 float curl=cloud(p*vec2(2.31,2.73)+vec2(1.2*n,-1.31*time));
 float streaks=cloud(p*vec2(.561,6.87)+.514*n);
 float w=windowed(u,.336)*air.z;
 float torn=unit(.56*n+.19*curl+.33*streaks);
 float silk=unit(.692+1.97*(torn-.51)-.603*x);
 float joint=exp(-abs(v+.23+.274*(curl-.51))*16.);
 float edge=exp(-abs(x-.743+.27*(n-.5))*17.);
 float alight=smoothstep(.08,.67,silk)*windowed(UV.y,.273)*w;
 vec3 body;
 if(air.x<.5){
  float crest=pow(unit(curl+.23*streaks),4.);
  vec3 water=mix(vec3(.004,.063,.254),vec3(.146,.719,1.347),silk);
  float grain=cloud(p*vec2(10.23,8.194)+vec2(.0,3.149*n));
  float frost=pow(unit(grain+.161*curl),5.);
  body=water+vec3(.627,1.48,1.78)*(crest+.623*joint+edge*.69+air.y*.216)
   +vec3(.713,1.374,2.013)*frost;
  alight*=.396+.119*air.y;
 }else{
  float t=.26+.43*silk+.19*joint+.184*air.y+.116*curl-.117*u;
  body=coals(t)+vec3(2.31,.491,.051)*edge;
  alight*=.563+.148*air.y;
 }
 alight*=mix(1.,.21+.762*smoothstep(.421,.793,torn),air.y);
 ALBEDO=dye*body*alight;
 ALPHA=alight;
}
