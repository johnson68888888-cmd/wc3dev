// A tilted, turbulent accretion flow, its lensed far rim and a foreground band passing in front of the shadow.
shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D scene:hint_screen_texture,filter_linear_mipmap,repeat_disable;
varying flat vec4 mass;
varying flat vec2 scale;
void vertex(){
 mass=INSTANCE_CUSTOM;
 vec4 eye=MODELVIEW_MATRIX[3];
 float radius=length(MODEL_MATRIX[0].xyz);
 vec2 world=VERTEX.xy*2.;
 vec4 edge=PROJECTION_MATRIX*vec4(radius,radius,eye.z,1.);
 scale=.5*edge.xy/max(.001,edge.w);
 eye.xy+=world*radius;
 POSITION=PROJECTION_MATRIX*eye;
}
// Advect in polar coordinates with a radial shear. The inner edge orbits faster than the outer wake.
float disc(vec2 p,float t){
 float r=length(p);
 float turn=t*.718/pow(r+.097,1.46)-log(.073+r)*1.11;
 vec2 a=mat2(vec2(cos(turn),sin(turn)),vec2(-sin(turn),cos(turn)))*(p/max(.01,r));
 float eddy=cloud(a*2.53+vec2(r*9.,r*17.));
 float band=r+.038*(eddy-.5);
 vec2 uv=a*1.427+vec2(band*19.34,band*9.17);
 float knot=cloud(uv)*.51+cloud(uv*2.67)*.28+cloud(uv*5.34)*.21;
 float strings=.5+.5*cos(178.*band+a.x*5.83+knot*7.83);
 float extent=smoothstep(.207,.289,r)*(1.-smoothstep(.293,.971,r));
 return extent*(.093+3.41*knot*knot*knot)*(.691+.609*strings);
}
void fragment(){
 vec2 v=(UV-.5)*2.;
 float r=length(v);
 if(r>=1.)discard;
 float t=mass.x;
 float k=mass.y;
 float twist=.227+.063*sin(t*2.731);
 vec2 p=mat2(vec2(cos(twist),sin(twist)),vec2(-sin(twist),cos(twist)))*v;
 float horizon=.226+.026*mass.z;
 float d=r-horizon;
 float lens=(1.-smoothstep(.23,.962,r))*(.016+.037/max(.073,r));
 vec2 offset=v/max(.01,r)*scale*lens*k;
 vec3 sky=textureLod(scene,clamp(SCREEN_UV-offset,vec2(.001),vec2(.999)),.0).rgb;
 // Image the receding half of the disc above the shadow, with a fainter inverted arc below.
 float bend=exp(-p.x*p.x*8.96);
 float above=disc(vec2(p.x,(p.y+.232*bend)*4.764),t);
 float behind=above*(1.-smoothstep(-.071,.021,p.y))*smoothstep(.001,.057,d);
 float bottom=abs(p.y-.278*bend);
 float echo=(1.-smoothstep(.0,.023,bottom))*smoothstep(.0,.042,d)*smoothstep(.0,.13,p.y);
 vec2 stream=vec2(p.x,(p.y-.037*bend)*5.26);
 float foreground=disc(stream,t)*smoothstep(-.016,.027,p.y);
 float split=foreground+behind*.891+.467*echo;
 float filament=exp(-abs(d)*386.);
 float photon=.029/(.019+abs(d))*exp(-15.43*abs(d));
 float beaming=.779+.78*p.x;
 vec3 violet=mix(vec3(.361,.044,.834),vec3(.092,.303,1.034),.5+.49*p.x);
 vec3 core=vec3(1.39,.864,.51);
 vec3 rays=mix(violet,core,.057+.784*smoothstep(.261,1.28,split));
 vec3 color=sky*smoothstep(-.009,.037,d)*(1.-.791*exp(-4.21*max(.0,d)));
 color+=beaming*(split*rays+mix(violet,core,.462)*photon);
 color+=core*(filament*1.413+exp(-abs(d-.018)*247.)*.434);
 color+=violet*exp(-abs(d)*5.1)*smoothstep(.0,.149,d)*.161;
 ALBEDO=color;
 ALPHA=k*(1.-smoothstep(.836,.999,r));
}
