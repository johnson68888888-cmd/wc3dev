// A contact sheds long hot filings and a second, shorter hop after the first floor collision.
shader_type spatial;
render_mode fog_disabled,blend_add,unshaded,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 colour;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.z*17.;
 float a=random2(vec2(j,.77));
 float b=random2(vec2(j,1.13));
 float c=random2(vec2(j,5.71));
 float d=random2(vec2(j,2.28));
 float t=max(.0,f.x-.083*b*b);
 float angle=TAU*c;
 vec3 dir=mat3(MODEL_MATRIX)*vec3(cos(angle),.0,sin(angle));
 vec3 p=MODEL_MATRIX[3].xyz+dir*(.154+1.14*a)*(1.-exp(-3.17*t));
 float ground=terrain_at(p.xz);
 float v=(.39+5.27*b*b)*sqrt(length(MODEL_MATRIX[1].xyz));
 float hit=(v+sqrt(v*v+21.62*max(.0,p.y-ground)))/10.81;
 float tau=max(.0,t-hit);
 float back=.31*10.81*hit;
 p.y=max(ground+.017,t<hit?p.y+t*(v-5.405*t):ground+tau*(back-5.405*tau));
 vec3 speed=dir*(.154+1.14*a)*3.17*exp(-3.17*t);
 speed.y=t<hit?v-10.81*t:back-10.81*tau;
 vec4 view=VIEW_MATRIX*vec4(p,1.);
 vec2 vel=(VIEW_MATRIX*vec4(speed,0.)).xy;
 vec2 side=normalize(vec2(vel.y,-vel.x)+.00001);
 float k=smoothstep(.0,.018,t)*(1.-smoothstep(.19+.41*d,.63+.37*d,f.y));
 float size=.0121+.022*pow(a,4.);
 view.xy+=side*VERTEX.x*size-vel*VERTEX.y*.0321*(.23+d);
 POSITION=PROJECTION_MATRIX*view;
 colour=(COLOR.rgb+vec3(.427,.317,.189)*(1.-f.y))*(1.65+3.79*d)*k;
}
void fragment(){
 ALBEDO=colour;
 ALPHA=1.-smoothstep(.07,.48,length(UV-.5));
}
