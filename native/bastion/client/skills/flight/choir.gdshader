// Three articulated pairs. Overlapping coverts shade the bases of distinct, longer flight feathers.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/flight/seraphic.gdshaderinc"
varying vec3 pigment;
varying vec3 grain;
varying vec4 gloss;
varying vec3 lightdir;
varying vec3 tangent;
// On the main fan, the third primary carries the longest reach. Each tip clears its neighbour.
const vec2 tips[9]=vec2[](
 vec2(.967,.082),vec2(1.052,.093),vec2(1.127,.148),vec2(1.101,.206),vec2(1.227,.241),
 vec2(1.275,.327),vec2(1.373,.435),vec2(1.364,.548),vec2(1.304,.724));
vec3 point(float s,float pair){
 float elbow=sin(PI*s);
 if(pair<.5)return vec3(.257+.226*s+.16*elbow,.317+.703*pow(s,1.21),-.063-.283*s-.072*elbow);
 if(pair<1.5)return vec3(.244+1.134*pow(s,.991),.067-.147*elbow+.731*pow(s,3.37),-.071-.232*elbow);
 return vec3(.221+.612*pow(s,1.19),-.411+.466*pow(s,2.69)-.044*elbow,.047+.144*s);
}
vec3 plume(float s,float tier,float seed,float pair,vec4 m,float u,float x,float face,out vec3 dir){
 float large=1.-abs(pair-1.);
 vec3 root=shoulder(s,pair);
 vec3 tip=point(s,pair);
 float outer=smoothstep(.48,1.,s);
 float split=sin(18.61*s+.41*pair)+.413*sin(30.63*s);
 float bend=sin(m.x*3.241-3.417*s+pair);
 float spread=large*smoothstep(.57,.96,s);
 if(large>.5&&s>.646){
  vec2 hand=tips[int(24.*s+.5)-16];
  tip=vec3(hand,-.074-.137*sin(PI*s)+.059*split);
  tip.xy+=vec2(.037,.033)*bend;
  tip.y-=.093*pow(s,5.)*max(.0,m.z);
 }else{
  tip+=vec3(.031*split,.037*bend+.027*(seed-.493)+.023*split,.083*split);
 }
 dir=tip-root;
 vec2 side=normalize(vec2(-dir.y,dir.x));
 float reach=pow(.712,tier)*(.967+.079*seed);
 float w=pow(unit(sin(PI*pow(u,.863))),.83)*(1.31-.489*u);
 float width=(.037+.026*large+.019*outer+.013*seed)*w*(1.-.143*tier)*(1.-.177*spread);
 float bow=sin(PI*u);
 float curve=pair<.5?-.106:(pair<1.5?.014-.057*outer:-.049);
 float wave=sin(4.94*m.x-4.07*u+seed*6.2);
 vec3 p=mix(root,tip,u*reach);
 p.xy+=side*(width*x*(1.-.136*x)+curve*reach*bow+.009*wave*u*u);
 p.xy+=side*.0029*sin(17.*u+4.71*seed)*smoothstep(.42,.996,u);
 p.z+=face*(.026*tier*smoothstep(.0,.211,length(p.xy))+(.04-.044*abs(x))*bow)+.026*u*wave;
 p.z+=width*x*(.33+.31*seed-.186*outer+.111*bend);
 return p;
}
void vertex(){
 vec4 m=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float order=mod(floor(id*.5),54.);
 float pair=order<14.?.0:(order<39.?1.:2.);
 float s=order<14.?order/13.:(order<39.?(order-14.)/24.:(order-39.)/14.);
 float row=floor(id/108.);
 float tier=row>3.5?row-3.:row;
 float face=row>3.5?-1.:1.;
 float side=sideOf(id);
 float seed=random2(vec2(floor(id*.5),27.1));
 float born=opening(pair,seed,m);
 vec3 dir;
 vec3 p=plume(s,tier,seed,pair,m,UV.x,2.*UV.y-1.,face,dir);
 p=seraphic(p,pair,side,born,m);
 VERTEX=clearance(p,MODEL_MATRIX);
 tangent=normalize(mat3(MODELVIEW_MATRIX)*(dir*vec3(side,1.,1.)));
 lightdir=normalize(mat3(VIEW_MATRIX)*vec3(.46,.73,.61));
 float wave=halo(length(p.xy),pair,m.w);
 gloss=vec4(.048+.078*seed+wave*.891,tier,s,born);
 grain=vec3(seed,pair,s);
 pigment=COLOR.rgb;
}
void fragment(){
 float u=UV.x;
 float x=UV.y*2.-1.;
 float edge=abs(x);
 float seed=grain.x;
 float barbs=u-.138*edge-.031*edge*edge+.013*sin(u*8.3+seed*6.283);
 float scale=74.+31.*seed;
 float line=scale*barbs;
 float thick=fwidth(barbs);
 float fine=1.-smoothstep(.161,.63,thick*scale);
 float fibre_light=cos(line*TAU)*fine;
 float group=cos(barbs*76.+seed*127.13+.161*sin(19.08*barbs));
 float split=smoothstep(.872,.998,group)*(1.-smoothstep(.021,.052,thick));
 if(edge>.99-.473*split*smoothstep(.32,.77,u))discard;
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 float air=abs(dot(n,VIEW));
 float rim=pow(unit(1.-air),2.21);
 float sun=abs(dot(n,lightdir));
 float lay=smoothstep(.17,.926,u+.116*seed);
 float shade=.119+.891*lay;
 shade*=.527+.481*sun+.177*smoothstep(.42,.96,u);
 shade*=1.-edge*.417*(1.-.542*lay)-.24*split*edge;
 float thin=smoothstep(.756,.995,u+.038*group);
 float shaft=exp(-abs(x-.018)*27.)*(1.-smoothstep(.45,.88,u));
 float crease=exp(-abs(x+.092)*17.);
 float satin=pow(unit(1.-abs(dot(normalize(tangent),normalize(lightdir+VIEW)))),4.6);
 float metal=smoothstep(2.24,2.96,gloss.y)*(.38+.61*edge);
 float glint=gloss.x;
 vec3 pearl=mix(vec3(.137,.169,.269),vec3(.897,.941,1.069),.24+.76*lay);
 pearl*=shade*(.714+.327*seed+.241*fibre_light+.109*group-.271*crease+.163*sign(x));
 pearl+=vec3(1.09,.943,.728)*(.039+.182*thin+.16*satin)*shade;
 float tip=smoothstep(.839,.969,u+.026*group);
 float gold=tip*unit(.221+.79*edge+.61*metal)*(.49+.51*seed);
 float rachis=exp(-abs(x)*39.)*smoothstep(.076,.46,u)*(.49+.51*lay);
 vec3 bronze=mix(vec3(.071,.021,.011),vec3(1.637,.792,.172),unit(.026+.21*lay+.66*satin+.234*seed));
 vec3 body=mix(pearl,bronze*(.132+shade+.123*group-.213*sign(x)),unit(metal*.687+.28*gold+.476*rachis));
 vec3 spine=vec3(1.57,.781,.136)*(.71*gold+.48*shaft+.234*rim+.371*rachis);
 float flash=glint*(.062+.117*lay+.179*thin+.14*edge+.67*shaft+.673*metal);
 ALBEDO=pigment*gloss.w*(body+spine*(.176+.33*lay)+vec3(1.78,1.057,.357)*flash);
}
