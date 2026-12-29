// Read the same two blade vertices as the socket tests. The moving edge and its trail share the swing phase.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
varying vec4 ink;
varying vec4 spark;
vec3 track(int id,float at){
 int i=int(at);
 ivec2 p=ivec2(id%width,id/width+i*rows);
 ivec2 d=ivec2(0,rows);
 vec3 a=texelFetch(poses,p-d,0).xyz;
 vec3 b=texelFetch(poses,p,0).xyz;
 vec3 c=texelFetch(poses,p+d,0).xyz;
 vec3 e=texelFetch(poses,p+2*d,0).xyz;
 float t=fract(at);
 return b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-e+t*(3.*(b-c)+e-a)));
}
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j,1.14));
 float b=random2(vec2(j,4.32));
 float u=UV.x;
 float y=UV.y;
 float main_edge=1.-step(.5,j);
 float t=f.x-u*(.237+.041*a);
 float at=20.+6.7*smoothstep(-.551,-.087,t)+2.6*smoothstep(-.077,.077,t)+9.7*smoothstep(.118,.71,t);
 vec3 hilt=track(1265,at);
 vec3 edge=track(4500,at);
 float w=mix(.761+.339*b+.023*y,.42+.581*y,main_edge);
 vec3 point=mix(hilt,edge,w);
 vec3 advance=vec3(sin(.57743),.0,cos(.57743));
 point-=advance*.774*(smoothstep(.063,.47,f.x)-smoothstep(.063,.47,t));
 point.y+=u*.068*cos(u*6.7+j);
 VERTEX=point;
 ink=vec4(COLOR.rgb,f.y);
 spark=vec4(a,b,main_edge,f.x);
}
void fragment(){
 float n=surf(vec2(6.27*UV.x+spark.x*1.73,UV.y*1.31+spark.y*9.19-spark.w*5.91));
 float edge=exp(-abs(UV.y-.927)*39.);
 float hot=pow(unit(UV.y),2.16);
 float w=mix(windowed(UV.y,.43)*.63,.62*hot+1.71*edge,spark.z);
 float life=smoothstep(-.284,-.043,spark.w)*(1.-smoothstep(.139,.528,spark.w));
 ALBEDO=ink.rgb*(.537+.82*n)+vec3(1.82,1.73,1.81)*edge*spark.z;
 ALPHA=ink.a*w*life*(1.-smoothstep(.0,.98,UV.x))*(.337+1.17*n);
}
