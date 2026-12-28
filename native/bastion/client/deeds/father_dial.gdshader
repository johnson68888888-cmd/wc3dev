// The open face of the father's clock. Its hands run backwards and meet at midnight when time stops. Raw row: place,
// radius, bearing (past a turn: it faces the eye), how much of it is there, and the angle of the hands; below 0 it is
// the one he wears, whose middle stays open.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
varying vec2 at;
varying flat vec2 own;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float r=MODEL_MATRIX[3][0],yaw=MODEL_MATRIX[0][1];
 own=vec2(MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 at=VERTEX.xy*2.;
 if(yaw>7.)VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz+vec3(at*r,0.);
 else VERTEX=(VIEW_MATRIX*vec4(p+(vec3(cos(yaw),0.,-sin(yaw))*at.x+vec3(0.,1.,0.)*at.y)*r,1.)).xyz;
}
float line(float d,float w){return exp(-abs(d)/w);}
float hand(vec2 p,float angle,float len){
 float x=abs(p.x*cos(angle)+p.y*sin(angle)),y=p.x*sin(angle)-p.y*cos(angle);
 float lance=line(x+abs(y-len*.79)*.35-.042,.005);
 return (line(x,.007)+line(x,.021)*.24+lance)*smoothstep(-.17,-.06,y)*ebb(len,len-.035,y);
}
void fragment(){
 vec2 p=at;
 float r=length(p);
 if(r>1.)discard;
 float a=atan(p.y,p.x)/TAU+.5;
 float theta=abs(own.y),worn=own.y<0.?1.:0.;
 float gear=step(.34,sin(a*TAU*48.-theta*2.));
 float ornament=sin(a*TAU*6.+theta)*sin(a*TAU*6.-theta)*.17+.45;
 float ribs=line(r-ornament,.006)+line(r-ornament*.69,.004);
 float works=line(r-gear*.025-.739,.007)+line(r-.69,.004)+line(r-.58,.006)+ribs*.48+line(r-.118,.007);
 float sector=abs(fract(a*12.+.5)-.5),pin=abs(fract(a*60.+.5)-.5);
 float tick=ebb(.12,.018,pin)*smoothstep(.62,.64,r)*ebb(.687,.671,r);
 float index=line(sector*.82+abs(r-.805)*.7-.093,.009)+ebb(.03,.002,sector)*ebb(.191,.05,abs(r-.79));
 float arch=abs(r-.76)+(1.-sector)*.36-.29;
 float brass=index+tick*.88+line(arch,.005)*.53+works*.73;
 vec3 red=vec3(1.67,.027,.044),gold=vec3(1.94,1.13,.32);
 vec3 light=mix(red,gold,.49+worn*.45)*brass;
 light+=max(hand(p,theta,.702)+hand(p,-theta*.34,.47),line(r-.064,.021))*vec3(2.87,2.36,1.12);
 light+=red*((line(r-.196,.012)+line(r-.7,.047))*.38+exp(-4.8*r)*.28);
 float dark=ebb(.8,.685,r)*(.83-worn*.44)+brass*.37;
 float k=own.x*ebb(.985,.923,r)*mix(1.,smoothstep(.32,.61,r),worn);
 ALBEDO=light*k;
 ALPHA=clamp(dark,0.,1.)*k;
}
