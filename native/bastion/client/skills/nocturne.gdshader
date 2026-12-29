// Bats in silhouette bank through the lunar haze. The wing membrane dips between each pair of fingers.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 tint;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float i=floor(VERTEX.z*.5);
 float side=mod(VERTEX.z,2.)*2.-1.;
 float a=random2(vec2(i,77.+f.z));
 float b=random2(vec2(i,134.));
 float c=random2(vec2(347.43,i));
 float d=random2(vec2(i,51.2));
 float t=f.x;
 float kick=smoothstep(-.073,1.47,f.w);
 float angle=i*2.398+t*(.81+a*.67)+.61*kick;
 float orbit=.416+.73*b+.94*kick;
 float y=(d-.673)*.591+sin(angle*1.92)*.214+.21*sin(i+t*1.71);
 vec3 p=vec3(sin(angle)*orbit,y,cos(angle)*.43+.49+.37*c);
 float flap=sin(t*(23.+a*11.)+i);
 float bank=.43*sin(angle)-.42*cos(angle*2.37);
 float u=UV.x;
 float v=UV.y;
 float bone=pow(u,1.37);
 float thumb=.29*sin(PI*u)-.12*u;
 float fingers=.33*pow(1.-unit(u),.571)*(1.-.37*abs(sin(PI*u*3.73)));
 float body=.29*exp(-u*19.);
 float forward=thumb-(fingers+body)*v+body*.43;
 float height=flap*(u*.58+bone*.14)-.26*bone+u*bank*side-.21*sin(PI*u)*v;
 float span=u*(1.-flap*flap*.29);
 vec3 dir=normalize(vec3(cos(angle)*orbit,-.39+.231*cos(angle*1.92),-.47*sin(angle)));
 vec3 right=normalize(cross(dir,vec3(.0,1.,.0)));
 vec3 wing=right*side*span+dir*forward+vec3(.0,height,.0);
 float size=(.012+.097*c*c)*f.y*(.41+.61*a);
 VERTEX=p+wing*size;
 tint=COLOR.rgb*(vec3(.013,.001,.003)+vec3(.237,.003,.006)*pow(unit(1.-v),8.)*c);
}
void fragment(){
 ALBEDO=tint;
}
