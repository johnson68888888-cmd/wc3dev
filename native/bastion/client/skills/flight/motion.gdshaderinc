// A membrane, a quill and a ribbon all follow the shoulder before the trailing edge catches up.
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
vec3 clearance(vec3 p,mat4 model){
 vec3 at=(model*vec4(p,1.)).xyz;
 float h=at.y-terrain_at(at.xz);
 float offset=max(.0,.27-h);
 float lift=offset*offset/(offset+.161);
 vec3 up=vec3(model[0].y,model[1].y,model[2].y);
 return p+up*(lift/max(.0001,dot(up,up)));
}
vec2 turn2(vec2 p,float a){
 float s=sin(a),c=cos(a);
 return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
float impact(float t){return exp(-abs(t)*5.4);}
float gather(float t){return smoothstep(-1.32,-.51,t)*(1.-smoothstep(-.36,.012,t));}
float stroke(vec4 m,float u,float seed){
 float t=m.x;
 float drift=.065*sin(t*2.38-1.8*u+seed)+.018*sin(t*4.7-2.6*u+seed);
 float air=max(m.z,0.);
 float rise=.344*cos(6.9046*t-2.23-1.48*u)+.043*cos(13.809*t-2.1*u);
 float drive=m.w-.148*u;
 float lash=sin(PI*smoothstep(-.143,.29,drive))-.39*sin(PI*smoothstep(.24,.96,drive));
 return mix(drift,rise,air)+.278*gather(drive)-.287*lash;
}
vec3 sail(vec3 p,vec4 m,float spring,float seed){
 float u=length(p.xy);
 float chase=max(-m.z,.0);
 float bend=stroke(m,u,seed);
 float twist=.162+.91*chase+.18*max(.0,m.z)-.159*bend+.113*sin(2.01*m.x-2.38*u+seed);
 p.xy=turn2(p.xy,spring*bend+.09*chase);
 p.xz=turn2(p.xz,-twist-.87*(1.-m.y));
 p.z-=.061*smoothstep(.015,.32,u);
 return p;
}
vec3 raven(vec3 p,vec4 m,out float bend){
 float reach=length(p.xy);
 float tip=smoothstep(.04,.56,-p.y);
 bend=(.413+.473*tip)*smoothstep(-.06,.59,reach)+.058*sin(4.01*m.x-3.77*reach);
 p.xy=turn2(p.xy,bend);
 p.x*=1.343;
 p.y+=.06*reach+.076*sin(p.x*3.9);
 p.z-=.04*tip*sin(6.7*m.x-reach*7.)+.094*smoothstep(.01,.16,p.x);
 p=sail(p,m,.78,.37);
 p.x=max(p.x,.005);
 p.y=max(-.319,p.y);
 return p*(.34+.66*m.y);
}
float sideOf(float id){return mod(id,2.)*2.-1.;}
