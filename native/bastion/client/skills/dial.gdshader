// Flecked enamel, hand-set Roman hours, minute teeth and a dark glass lens over the turning gears.
shader_type spatial;
render_mode cull_disabled,blend_mix,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D backdrop:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 f;
varying vec3 dye;
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
}
float numeral(vec2 p,int n){
 float h=abs(p.y);
 if(h>.066||abs(p.x)>.151)return .0;
 float sep=.058;
 float size=n==1||n==5||n==10?.0:(n==3||n==7||n==12?2.:(n==8?3.:1.));
 float start=-size*sep*.5;
 float distance_field=1.;
 for(int j=0;j<4;j++){
  if(float(j)>size)break;
  int type=1;
  if((n>=10&&j==0)||(n==9&&j==1))type=10;
  if((n>=5&&n<=8&&j==0)||(n==4&&j==1))type=5;
  float x=p.x-start-float(j)*sep;
  float d=abs(x);
  if(type==5)d=abs(abs(x)-.254*(.066+p.y));
  if(type==10)d=abs(abs(x)-.332*h);
  distance_field=min(distance_field,d);
 }
 return (1.-smoothstep(.006,.015,distance_field))*(1.-smoothstep(.054,.066,h));
}
float track(float r,float radius,float w){return 1.-smoothstep(w,w+.0035,abs(r-radius));}
void fragment(){
 vec2 p=(UV*2.-1.)*1.08;
 p.y=-p.y;
 float r=length(p);
 if(r>1.012)discard;
 float a=atan(p.x,p.y+.00001);
 float turn=a/TAU;
 float hour=mod(floor(turn*12.+.5)+12.,12.);
 float local=(fract(turn*12.+.5)-.5)*TAU/12.;
 float roman=numeral(vec2(sin(local)*r,r*cos(local)-.811),hour==0.?12:int(hour));
 float v=abs(fract(turn*60.+.5)-.5);
 float minute=(1.-smoothstep(.041,.107,v))*step(.896,r)*step(r,.936);
 float arc=track(r,.722,.003)+track(r,.702,.001)+track(r,.968,.007)+track(r,.941,.002);
 float n=surf(p*8.41);
 float plume=surf(p*2.1+f.x*.29);
 float k=smoothstep(.0,.39,f.y);
 vec3 bg=texture(backdrop,clamp(SCREEN_UV+p*.014*(n+.41)*k,.0,1.)).rgb;
 vec3 blue=mix(vec3(.017,.041,.051),vec3(.039,.37,.461),plume*plume);
 vec3 glass=mix(bg*.49,blue,.78);
 vec3 gold=vec3(2.341,1.374,.429)*(.73+.61*n);
 vec3 sheen=vec3(.286,1.07,1.56)*exp(-abs(r-.661)*33.)*(.27+.6*plume);
 ALBEDO=dye*(glass+gold*(roman+arc*.64+minute*.82)+sheen);
 ALPHA=f.y*(.73+.24*smoothstep(.61,.72,r))*(1.-smoothstep(.977,1.01,r));
}
