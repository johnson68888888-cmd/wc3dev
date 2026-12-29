// A clear, thin blade of water. Reflection is concentrated in the folded leading bevel.
shader_type spatial;
render_mode blend_mix,cull_disabled,unshaded,shadows_disabled,depth_draw_never;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/slash.gdshaderinc"
uniform sampler2D back:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 fx;
varying vec3 pos;
varying vec3 dye;
varying vec3 radial;
varying float life;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float i=fx.x;
 float u=UV.x;
 float w=UV.y*2.-1.;
 float a=blade_angle(u,i,t);
 float head=carved(t);
 float done=max(.0,1.-fx.w);
 float f=vl(vec2(u*8.-t*4.,i*4.+w*.09+fx.z));
 float rip=vl(vec2(u*14.-t*9.,i+w*2.1+fx.z));
 VERTEX=arc_point(a,i,u,w);
 float fall=done*done*(.21+.31*rip);
 VERTEX.y+=.041*(f-.5)+.103*(rip-.5)*w*w-fall;
 VERTEX.xz*=1.+.045*done+.021*(f-.5)+.059*(rip-.5)*w*w;
 radial=mat3(MODEL_MATRIX)*vec3(sin(a),0.,cos(a));
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 dye=COLOR.rgb;
 float shed=smoothstep(.086,.84,t)*(.026+.096*abs(sin(i*4.17)));
 life=smoothstep(.0,.023,head-u)*smoothstep(shed,shed+.104,u)*windowed(u,.042);
}
float wave_loss(float u,float t,float w,float fold){
 float fault=cloud(vec2(u*22.-t*1.57,fx.x*4.13+w*.16+fold*.24));
 float loss=smoothstep(.05,.74,t)*(1.-smoothstep(.226,.369,fault));
 return 1.-loss*.867;
}
vec3 wave_normal(float bend,float fold,float noise){
 vec3 direction=normalize(radial);
 vec3 tangent=vec3(direction.z,0.,-direction.x);
 return normalize(direction+vec3(.0,bend*.74-.417+.29*(fold-.5),.0)+tangent*(noise-.5)*.57);
}
void fragment(){
 float u=UV.x;
 float w=UV.y*2.-1.;
 float t=fx.y;
 float edge=abs(w);
 vec2 p=vec2(13.1*u-3.81*t+fx.x*1.91,2.81*w+fx.z);
 float noise=surf(p*.477);
 float fold=surf(p*vec2(.59,1.46)+noise*1.043);
 float grain=cloud(p*vec2(2.46,3.31)+fold);
 float fine=cloud(p*vec2(9.4,13.57)+noise*1.83);
 float bank=sin(TAU*u*2.34+fx.x*2.17-.639*t);
 float bend=w+.227*(noise-.43)+.14*(fold-.51)+.106*bank;
 float erosion=unit((1.-fx.w)*.982+.247*edge*edge+.043*bank);
 float shard=cloud(vec2(u*19.71-5.31*t,3.19*w+fx.z)+fold*.68);
 float holes=smoothstep(.333,.455,shard*.61+.27*fold+.18*grain+.126*noise-.197*edge);
 float skin=smoothstep(erosion-.031,erosion+.093,fold*.61+noise*.14+grain*.25)*mix(.041,1.,holes);
 skin*=wave_loss(u,t,w,fold);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-pos);
 vec3 normal=wave_normal(bend,fold,noise);
 vec3 reflected=reflect(-eye,normal);
 float grazing=rim_light(eye,normal);
 float moon=smoothstep(-.36,.63,reflected.y+.173*bank);
 float glossy=pow(unit(1.-abs(reflected.y-.64)),16.);
 vec2 shift=(mat3(VIEW_MATRIX)*normal).xy*(.013+.027*edge+.019*noise);
 vec3 bg=texture(back,SCREEN_UV+shift).rgb;
 vec3 steel=mix(vec3(.006,.014,.025),vec3(.236,.366,.494),unit(.48*moon+.57*grazing+.14*fold));
 vec3 glass=mix(bg*vec3(.67,.87,.977),steel,.441+.29*edge);
 float bright=pow(unit(1.-abs(bend-.73)*8.7),1.71);
 float thin=pow(unit(1.-abs(bend+.776)*8.6),1.299);
 float caustic=pow(unit(1.-abs(bend-.243+.21*bank)*6.4),2.);
 float dark=1.-smoothstep(.071,.183,abs(bend+.543+.059*bank));
 dark*=.64+.34*smoothstep(.24,.68,noise+.26*(grain-.4));
 float trace=pow(unit(.5+.5*sin(45.*bend+1.19*fold+u*3.14+fx.x*13.1)),11.);
 float spark=smoothstep(.581,.837,grain+.39*(noise-.46));
 float speck=pow(unit(fine+.33*grain-.17),11.);
 float side=smoothstep(.27,.73,fold+.34*(noise-.61));
 float lift=1.36*bright+1.83*thin+.464*caustic+1.29*glossy+.91*trace*spark+.37*grazing*grazing;
 lift+=.41*side*smoothstep(.26,.76,noise+.32*(shard-.41));
 float flash=pow(unit(1.-abs(carved(t)-u)*7.),2.)*(1.-smoothstep(.056,.204,t));
 float gleam=1.29-.876*smoothstep(.299,.847,t);
 vec3 shine=vec3(.64,.886,1.173);
 vec3 colour=mix(glass+shine*lift*gleam,vec3(.002,.005,.009),dark);
 colour+=shine*(.75*speck+1.46*flash+spark*trace*.441);
 float wet=.309+.547*dark+.218*moon+.481*lift+.74*flash+.22*edge;
 float erase=smoothstep(.0,.34,fx.w)*(1.-.254*smoothstep(.46,1.,t));
 ALBEDO=dye*colour;
 ALPHA=life*erase*skin*unit(wet);
}
