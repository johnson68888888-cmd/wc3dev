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
 float drift=.073*sin(t*2.38-1.8*u+seed)+.024*sin(t*4.7-2.6*u+seed)+.032*sin(t*1.43+seed*.81);
 float air=max(m.z,0.);
 float phase=6.9046*t-2.13-1.17*u-.41*u*u+seed*.69;
 float rise=.395*cos(phase+.197*sin(phase-1.31))-.059*sin(2.*phase+.42);
 float drive=m.w-.148*u;
 float lash=sin(PI*smoothstep(-.143,.29,drive))-.39*sin(PI*smoothstep(.24,.96,drive));
 float billow=.147*sin(PI*smoothstep(.236,.994,m.y));
 return mix(drift,rise,air)+.318*gather(drive)-.361*lash+billow;
}
vec3 sail_at(vec3 p,vec4 m,float spring,float seed,float u){
 float chase=max(-m.z,.0);
 float bend=stroke(m,u,seed);
 float wrist=smoothstep(.29,.89,u);
 float flex=stroke(m,max(.0,u-.337),seed)-bend;
 float air=max(.0,m.z);
 float twist=.154+.667*chase+.106*air-.18*bend+.102*sin(2.01*m.x-2.38*u+seed);
 twist+=wrist*(1.24*flex-.12*air+.11*chase+.064*cos(m.x*3.19-4.13*u));
 p.y-=wrist*spring*(.363*flex+.026*chase);
 p.z-=.109*sin(PI*unit(u))*(.602+.98*air);
 p.z+=wrist*(.041*cos(3.38*m.x-3.8*u+seed)-.047*chase);
 p.xy=turn2(p.xy,spring*bend+.09*chase);
 p.xz=turn2(p.xz,-twist-.87*(1.-m.y));
 p.z-=.089*smoothstep(.015,.32,u);
 return p;
}
vec3 sail(vec3 p,vec4 m,float spring,float seed){
 return sail_at(p,m,spring,seed,length(p.xy));
}
vec3 raven(vec3 p,vec4 m,out float bend){
 // Integrate the curving shaft from the upper joint. Roll each cross-section into its tangent.
 float shoulder=smoothstep(.015,.25,p.x);
 float sweep=max(.0,.159-p.y);
 float tip=smoothstep(.29,.791,sweep);
 float curl=sin(3.36*m.x-5.41*sweep+2.34*p.x);
 float tilt=.363+.061*sin(m.x*2.46-.69);
 float angle=tilt+(1.751+.14*curl)*sweep;
 vec2 joint=turn2(vec2(.264,.159),tilt);
 vec2 path=turn2(vec2(.0,-sweep),.5*(tilt+angle));
 vec2 section=turn2(vec2((p.x-.264)*(1.+.372*tip),max(.0,p.y-.159)),angle);
 vec2 hook=joint+path+section;
 hook.y+=.091+.174*tip+.053*tip*curl;
 hook.x+=.074*tip+.019*tip*sin(28.2*p.x+1.87*m.x);
 bend=mix(.436,angle,shoulder);
 p.xy=mix(turn2(p.xy,.436),hook,shoulder);
 p.x=1.176*p.x+.143*shoulder*(1.-.81*tip);
 p.y+=.059*sin(p.x*5.18)+.057*tip;
 p.z-=.036*tip*sin(6.7*m.x-7.28*sweep)+.149*smoothstep(.01,.46,p.x);
 p.z+=.042*curl*tip;
 float leverage=.426+.341*smoothstep(.126,.809,p.x);
 p=sail(p,m,leverage,.37);
 p.x+=.049*shoulder*(1.-tip);
 p.x=max(p.x,.005);
 if(p.y<-.19)p.y=-.19-.17*(1.-exp((p.y+.19)*5.88));
 return p*(.34+.66*m.y);
}
float sideOf(float id){return mod(id,2.)*2.-1.;}
