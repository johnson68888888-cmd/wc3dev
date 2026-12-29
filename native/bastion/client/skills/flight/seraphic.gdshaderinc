// Three independent shoulder arcs. The high crown and the low train move behind the main wrist.
#include "res://skills/flight/motion.gdshaderinc"
vec3 shoulder(float s,float pair){
 float bow=sin(PI*s);
 if(pair<.5)return vec3(.039+.187*s,.054+.436*s,-.069*s-.087*bow);
 if(pair<1.5)return vec3(.024+.631*s,.061+.381*s+.074*bow+.031*sin(s*8.49),-.139*bow);
 return vec3(.031+.382*s,.007-.047*s-.086*bow,-.023-.043*s);
}
float opening(float pair,float seed,vec4 m){
 float start=pair<.5?.077:(pair<1.5?.0:.196);
 return smoothstep(start,start+.679,m.y-.083*seed);
}
vec3 seraphic(vec3 p,float pair,float side,float born,vec4 m){
 float stroke_time=m.x*2.384-.69*pair;
 float lift=.059*sin(stroke_time-.81*length(p.xy))+.019*sin(m.x*1.67+side);
 float spring=.59;
 float wake=.0;
 if(pair<.5){
  spring=.296;
  lift=lift*.67+.029;
  wake=.071;
 }else if(pair>1.5){
  spring=.308;
  lift=.367*lift-.037+.065*sin(m.x*3.417-.63);
  wake=.059;
 }
 float radius=length(p.xy);
 float reach=smoothstep(.039,.571,radius);
 p.z-=wake*reach;
 p.xy=turn2(p.xy,(.186-.113*pair)*(1.-born)+lift);
 // Long primaries twist together beyond the wrist, shorter coverts respond at their own radius.
 float lag=radius;
 if(pair>.5&&pair<1.5&&radius>.708)lag=.708+.56*(1.-exp((.708-radius)/.56));
 p=sail_at(p,m,spring,.52*pair+.031*side,lag);
 p.x=max(.016,p.x)*side;
 if(p.y<-.226)p.y=-.226-.157*(1.-exp((p.y+.226)*6.37));
 return p*max(.0001,born*(.754+.246*m.y));
}
float halo(float distance,float pair,float time){
 float age=time+.561-.098*pair;
 return exp(-abs(.83*distance-1.72*age)*9.4)+impact(time)*.66;
}
