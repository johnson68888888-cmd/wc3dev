// Translucent gilded glass. Sweep the seams upwards, then separate and tumble each pane about its own centre.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 surface;
varying vec3 dye;
varying vec4 fx;
varying vec3 world;
varying vec3 phase;
vec3 turn(vec3 p,vec3 axis,float angle){
 return p*cos(angle)+cross(axis,p)*sin(angle)+axis*dot(p,axis)*(1.-cos(angle));
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 surface=VERTEX;
 dye=COLOR.rgb;
 vec3 mid=normalize(NORMAL);
 float a=random2(mid.xy*153.+fx.x);
 float b=random2(mid.xz*179.-fx.x);
 float c=random2(mid.zy*267.+fx.x);
 float u=max(.0,fx.z-.14*c-.17*(1.-mid.y));
 float lift=smoothstep(-.398,.0,fx.y);
 float fall=1.-smoothstep(.34+.41*c,.87+.39*c,u);
 float size=1.-smoothstep(.21,.79+.23*a,u);
 vec3 axis=normalize(vec3(a-.5,b-.5,.63-c));
 vec3 centre=mid*(1.+(.13+.51*b)*u);
 centre.y+=(.12+.56*a)*u-1.81*u*u;
 vec3 rotated=turn(VERTEX-mid,axis,u*(8.+15.*c));
 VERTEX=(centre+rotated*size)*(.21+.79*lift);
 world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 phase=vec3(a,fall,u);
 NORMAL=turn(surface,axis,u*(8.+15.*c));
}
void fragment(){
 vec3 n=normalize(surface);
 float t=fx.y;
 float rim=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.64);
 float h=n.y;
 float axis=atan(n.z,n.x+.00001);
 float filigree=sin(axis*5.+.21*sin(4.61*h));
 float k=cloud(n.xz*2.81+vec2(1.,-1.)*(h*4.7-t*.61));
 float w=field(n*4.17+k*1.36-t*.52);
 float speck=cloud(vec2(axis*13.,h*36.+t*2.31));
 float flute=abs(filigree)*pow(max(0.,1.-h),.456);
 float arch=abs(flute-.51*pow(unit(1.-h),.131));
 float metal=exp(-abs(flute-.029)*109.)+.51*exp(-arch*139.);
 float feather=smoothstep(.51,.89,w*.89+.34*speck)*exp(-arch*11.);
 float formation=1.67*smoothstep(-.37,.147,t)-.243-h+.13*(k-.41);
 float veil=smoothstep(-.06,.089,formation);
 float line=exp(-abs(formation)*26.);
 float fill=smoothstep(.0,.13,min(UV.x,min(UV.y,1.-UV.x-UV.y)));
 float split=1.-fill;
 float burst=exp(-max(.0,fx.z)*6.47)*smoothstep(-.048,.013,fx.z);
 float shine=(.34+.82*phase.x)*(.41+.71*k);
 float rain=smoothstep(.64,.88,speck*.69+w*.58);
 float base=unit(1.-h*2.8);
 float core=unit((.21+.79*k)*(.67*rim+base*.26+metal*.58+line+feather));
 float glint=split*(.027+burst*.81)+rain*.141+metal*.46+line;
 vec3 amber=vec3(.93,.368,.055);
 vec3 gold=vec3(2.43,1.379,.395);
 vec3 ivory=vec3(3.54,2.76,1.375);
 float light=core*(.81+.49*w)+.092*w*w;
 vec3 colour=amber*light*.68+gold*(glint*.51+rim*shine*.77)+ivory*(rim*rim+line)*.69;
 colour+=burst*(.11+shine*.34)*gold+phase.z*ivory*(1.-fill)*.44;
 float ground=smoothstep(-.07,.084,world.y-terrain_at(world.xz));
 float alpha=unit(.045+.24*core+.36*glint+.146*rim+.064*base+burst*.21);
 float strength=veil*phase.y*ground*(FRONT_FACING?.63:.42);
 ALBEDO=colour*dye*strength;
 ALPHA=alpha*strength;
}
