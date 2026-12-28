// Bowls of water break into curved sheets as momentum carries the crown above the rim.
shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec3 pos;
varying vec4 tint_at;
varying vec3 sample_at;
varying vec3 outward;
void vertex(){
 float id=VERTEX.z;
 float t=INSTANCE_CUSTOM.y;
 float family=INSTANCE_CUSTOM.x;
 float seed=id+INSTANCE_CUSTOM.z;
 float a=random2(vec2(seed,.19));
 float b=random2(vec2(seed,3.17));
 float c=random2(vec2(seed,.68));
 float d=random2(vec2(seed,.92));
 float speed=.59+.33*b;
 bool top=family<1.5;
 float u=fract(t*speed+b);
 float time=u/speed;
 float v=UV.x;
 float x=2.*UV.y-1.;
 float turn=id*2.4+a*.56-t*(top?1.54:.91)-v*(.56+.25*d);
 vec2 p=vec2(x*1.54+id*4.11,v*2.64-.83*time+a);
 float n=broad(p*1.12)-.5;
 float m=broad(p*2.26)-.5;
 float fold=broad(p.yx*.81+vec2(-.28*t,id));
 float crest=max(.0,(1.-x*x)*.45+.21+n*.83+.31*m+fold*.31);
 float lengthwise=v*(.53+.58*u);
 float spread=(.14+.53*a)*(1.-.43*v)*x;
 float angle=turn+spread+.12*n+.052*m;
 vec2 axis=vec2(sin(angle),cos(angle));
 float height;
 float radius;
 if(top){
  float hump=.297+.21*b;
  height=.746+(.077*sin(turn*3.+2.61*t)+n*.11)*v;
  height+=hump*crest*sin(min(1.,1.02*lengthwise)*2.21)*(.58+.46*c);
  height-=.14*v*smoothstep(.64,1.,u);
  radius=.69+lengthwise*(.29+.53*c)+.27*n+.13*m+.09*sin(v*3.);
 }else{
  height=lengthwise*(.33+.88*c)*crest*(1.34-.7*u)+v*n*.18;
  height-=smoothstep(.44,1.,u)*v*.37;
  radius=.36+.29*d+(.09+.49*a)*lengthwise+n*.21+m*.11;
  if(family>2.5){
   radius*=.83;
   height*=1.5;
  }
 }
 VERTEX=vec3(axis.x*radius,height,axis.y*radius);
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 tint_at=vec4(INSTANCE_CUSTOM.w*windowed(u,.26),n,m,family);
 dye=COLOR.rgb;
 sample_at=vec3(p*2.51,id);
 outward=vec3(axis.x,.0,axis.y);
}
void fragment(){
 vec3 eye=normalize(CAMERA_POSITION_WORLD-pos);
 float face=dot(eye,outward);
 float n=field(sample_at);
 float b=cloud(sample_at.xy*2.8+n);
 float fine=cloud(sample_at.yx*6.5+b);
 float v=UV.x;
 float edge=abs(UV.y*2.-1.);
 float erode=.13+.2*v+.19*v*v+.26*edge*edge;
 float mass=n*.56+b*.34+fine*.1+tint_at.y*.29+tint_at.z*.13;
 float mask=smoothstep(.0,.117,mass-erode)*windowed(v,.12)*windowed(UV.y,.21);
 float rim=unit(1.-abs(mass-erode-.078)*9.);
 float spark=pow(ridges(sample_at.yx*.83+n+b*.48),12.);
 float white=rim*.81+spark*.46+.21+v*.24;
 float shine=smoothstep(.47,.74,n+b*.19);
 vec3 blue=vec3(.014,.044,.067);
 vec3 light=vec3(.246,.34,.384)*(.51+.41*shine);
 vec3 colour=mix(blue,light,unit(white*.64+shine*.27))+vec3(.19,.29,.36)*square(rim);
 ALBEDO=dye*colour;
 float depth=tint_at.w<1.5?mix(.24,1.,smoothstep(-.83,.2,face)):1.;
 ALPHA=mask*depth*tint_at.x*(.329+.45*rim+.34*shine+.117*spark);
}
