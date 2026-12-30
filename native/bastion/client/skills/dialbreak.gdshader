// One piece of the split dial per instance. The break runs along three rings, as in clockwork.gd.
shader_type spatial;
render_mode cull_disabled,unshaded;
#define LOOSE
#include "res://skills/dial.gdshaderinc"
#include "res://skills/pieces.gdshaderinc"
varying flat vec4 bit;
const vec3 COUNT=vec3(5.,8.,11.);
const vec3 FIRST=vec3(0.,5.,13.);
int ring_of(int id){return id<5?0:id<13?1:2;}
float saw(float x){return abs(fract(x)-.5)*2.;}
// Straight chords between uneven corners, the way glazed metal parts.
float cut(vec2 p){
 float round=atan(p.y,p.x)/TAU;
 float r=length(p)+.083*saw(round*7.+.3)-.061*saw(round*11.);
 int ring=r<.36?0:r<.69?1:2;
 float jag=.031*saw(length(p)*3.7+float(ring)*.37)-.013*saw(length(p)*9.1);
 float turn=fract(round+.13*float(ring)+jag+1.);
 return FIRST[ring]+min(COUNT[ring]-1.,floor(turn*COUNT[ring]));
}
void vertex(){
 bit=INSTANCE_CUSTOM;
 int id=int(bit.y+.5);
 int ring=ring_of(id);
 float angle=((float(id)-FIRST[ring]+.5)/COUNT[ring]-.13*float(ring))*TAU;
 vec3 middle=vec3(cos(angle),sin(angle),0.)*vec3(.2,.52,.85)[ring];
 vec3 h=vec3(random2(vec2(bit.z,bit.y)),random2(vec2(bit.y,3.71)),random2(vec2(bit.y+1.7,bit.z)));
 float t=bit.x;
 float burst=1.-exp(-4.1*t);
 vec3 axis=normalize(h-.5+vec3(.01,.02,.0));
 vec3 down=inverse(mat3(MODEL_MATRIX))*vec3(0.,-4.9*t*t,0.);
 point=VERTEX;
 escapement=vec4(0.,1.,1.,0.);
 stain=COLOR.rgb;
 finish=UV.x;
 key_light=normalize(mat3(VIEW_MATRIX)*vec3(-.478,.714,.421));
 VERTEX=spin(axis,t*(2.1+5.3*h.x))*(VERTEX-middle)+middle*(1.+burst*(.29+.61*h.y))+vec3(0.,0.,burst*(.11+.73*h.z))+down;
}
void fragment(){
 if(abs(cut(point.xy)-bit.y)>.5)discard;
 float wear=cloud(point.xy*4.3+bit.z)*.7+.3*cloud(point.yx*13.);
 float left=wear+.24-1.31*smoothstep(.13,bit.w,bit.x);
 if(left<0.)discard;
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 vec2 e=vec2(.0063,-.0063);
 float seam=step(.5,abs(cut(point.xy+e.xx)-bit.y))+step(.5,abs(cut(point.xy+e.xy)-bit.y));
 seam=min(1.,seam+step(.5,abs(cut(point.xy+e.yx)-bit.y))+step(.5,abs(cut(point.xy+e.yy)-bit.y)));
 float burnt=(1.-smoothstep(0.,.06,left))*smoothstep(.13,.2,bit.x);
 vec3 light=vec3(.71,1.62,2.41)*seam*1.4*exp(-bit.x*15.)+vec3(1.9,.97,.27)*burnt;
 ALBEDO=dial_face(n*sign(dot(n,VIEW)),VIEW,.0)*(1.31+.8*exp(-bit.x*9.))+light;
}
