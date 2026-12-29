// Flight coordinates in breast lengths. +Z points through the beak, +Y through the crown.
#include "res://skills/furnace.gdshaderinc"
vec3 throat(float t,vec4 f){
 float bend=.118*sin(4.37*f.x+.41*t)+.184*f.z;
 float y=.05+t*(1.37-.17*f.z)+.11*sin(PI*t);
 float z=.273+.672*t-.181*sin(t*PI*1.27)+bend*t;
 return vec3(.21*f.w*t*t,y,z);
}
float girth(float t){
 return .186+.229*(1.-smoothstep(.02,.58,t))+.034*smoothstep(.59,.96,t);
}
vec3 face(vec3 p,vec4 f){
 float turn=f.w+.087*cos(3.69*f.x);
 float nod=.04+.117*sin(f.x*4.69-.14)+.42*f.z;
 vec2 yz=mat2(vec2(cos(nod),sin(nod)),vec2(-sin(nod),cos(nod)))*p.yz;
 vec2 xz=mat2(vec2(cos(turn),-sin(turn)),vec2(sin(turn),cos(turn)))*vec2(p.x,yz.y);
 return throat(1.,f)+vec3(xz.x,yz.x,xz.y);
}
vec3 torso(float t){
 return vec3(0.,-.026-.327*(1.-t)*(1.-t),-1.43+2.156*t);
}
vec2 breast(float t){
 float r=sqrt(max(0.,1.-pow(abs(t*2.-1.),2.)))*(.61+.59*t);
 return vec2(.449,.578)*r;
}
float billow(float t,vec4 f){
 return .398*cos(5.91*f.x-1.68*t-2.67)+.13*sin(3.267*f.x-1.13*t);
}
// The wrist turns first. Flexible primaries complete the stroke later and fold aft in the dive.
vec3 beat_wing(vec3 p,vec4 f){
 float s=unit(p.x*.223);
 float close=1.-f.y+.72*f.z;
 float fan=smoothstep(1.14,1.911,f.x)-smoothstep(2.171,2.93,f.x);
 float wave=billow(s,f);
 float up=mix(.086+wave,.157+.078*sin(f.x*4.83-2.3*s),fan)+.281*close;
 float sweep=.057+.791*close*s+.091*wave;
 float rise=up+.113*s*(1.-fan)+.071*sin(f.x*4.17-5.43*s);
 vec2 xy=mat2(vec2(cos(rise),sin(rise)),vec2(-sin(rise),cos(rise)))*p.xy;
 vec2 xz=mat2(vec2(cos(sweep),-sin(sweep)),vec2(sin(sweep),cos(sweep)))*vec2(xy.x,p.z);
 return vec3(xz.x,xy.y,xz.y);
}
vec3 wrist(float s){
 float bend=sin(PI*s);
 return vec3(.086+2.168*s+.646*pow(s,4.),.113+.67*s+.219*bend,.121+.521*bend-.169*s);
}
vec3 fan_end(float s){
 float a=sin(s*PI);
 return vec3(.53+3.783*s+.064*a,-1.162+.517*s+1.571*s*s*s,-1.177-.843*a+.568*s);
}
vec3 vane(float id,float u,float v,vec4 f){
 float layer=floor(id/24.);
 float at=mod(id,24.);
 float tier=ceil(layer*.5);
 float grain=random2(vec2(id,1.717));
 float side=mod(layer,2.)*2.-1.;
 float s=unit((at+.364*(grain-.5)+.347*sin(tier*3.973))/23.);
 float tip=smoothstep(.49,1.,s);
 vec3 a=wrist(s);
 vec3 end=fan_end(s);
 vec3 span=end-a;
 float lengthwise=(1.-tier*.177)*(.891+.183*grain+.077*sin(19.*s+1.46*tier));
 if(tier<.5)lengthwise+=.069*tip+.08*sin(.763*at);
 float arc=u*lengthwise;
 float spread=sin(3.728*s+.791*tier);
 a+=vec3(.034*spread,.073*spread,.038*spread)*tier;
 a.y+=.107*sin(tier*1.617+3.73*s);
 float camber=sin(arc*PI);
 vec3 p=a+span*arc+vec3(.169-.22*tip,-.18+.271*tip+sin(13.21*s)*.104,.21)*camber;
 float w=(.198-.031*tier*.53)*(.93+.194*grain);
 float curve=pow(max(0.,sin(u*PI)),.619)*(.76+.45*u);
 float width=w*(curve+.62*(1.-smoothstep(.0,.36,u)));
 vec3 across=normalize(vec3(1.-.78*tip,tip*.977+.158,.191+.596*tip));
 float cover=(.106+tier*.041)*(.718+camber*.61)+.033*(1.-v*v);
 p+=across*width*v;
 p+=normalize(vec3(-.49*s,.752,.87))*(side*min(1.,tier)*cover+.036*(1.-v*v)-.035*v);
 p.y+=u*u*.081*sin(s*13.+f.x*5.7+grain*.68);
 return beat_wing(p,f);
}
vec3 crest(float index,float u,float v,vec4 f){
 float side=mod(index,2.)*2.-1.;
 float i=floor(index*.5);
 float h=i/7.;
 float bend=.113*sin(i*3.34+1.267);
 float w=.087+.051*sin(i*2.241);
 float lengthwise=1.611-.957*h+.19*cos(i*2.72);
 vec3 a=vec3((.053+.113*h)*side,.193-.128*h,-.052);
 float arc=sin(u*PI);
 float flutter=.116*sin(6.931*u-4.2*f.x+.51*i);
 vec3 p=a+u*lengthwise*vec3(side*(.041+.36*h),.583-.473*h+bend,-.926-h*.31);
 p+=vec3(side*.077*arc,.211*arc+flutter*u,-.103*arc);
 p+=w*pow(max(0.,arc),.56)*vec3(.58*side*v,.87*v,.33*v+.23*(1.-v*v));
 return face(p,f);
}
vec3 plume_tail(float id,float u,float v,vec4 f){
 float index=mod(id,9.);
 float k=ceil(index*.5);
 float a=mod(index,2.)*2.-1.;
 float s=k*.25;
 float tier=floor(id/9.);
 float w=(.256-.067*s)*(1.-.332*tier);
 float arc=sin(u*PI);
 float r=sin(u*PI*.5);
 float t=f.x;
 float open=(.76+.24*f.y)*(1.-.512*f.z);
 float wave=t*4.71-u*6.384-s*2.97;
 float reach=(4.627-1.933*s+.378*sin(2.71*index))*(1.-.221*tier);
 float flare=smoothstep(.61,.962,u);
 float wind=sin(7.71*u+3.421*index-t*3.147);
 float x=a*s*open*(1.99*u+1.193*arc+.416*sin(7.91*u)*u+.323*u*cos(wave));
 x+=.27*sin(3.78*t-6.923*u)*u+.157*tier*a*r+.347*wind*flare;
 float y=-.22-.189*tier-u*reach*(.779-.168*s-.311*f.z)+.343*u*sin(wave);
 y-=.429*arc+.173*flare*wind;
 float z=-.948-reach*u*(.803+.327*f.z)+.327*sin(PI*u*2.87)-.372*s*r+.37*u*cos(wave)+.33*flare*wind;
 float petal=.62*arc+.727*exp(-pow(abs(u-.751)*8.843,2.));
 float edge=w*(.102+petal)*smoothstep(.0,.187,1.-u);
 float twist=.474*a*sin(wave*.641)+.18*a;
 return vec3(x,y,z)+edge*vec3(v*cos(twist),v*.47*sin(twist),v*sin(twist)+.221*(1.-v*v));
}
