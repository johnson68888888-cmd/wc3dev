// Loose feathers pitch and roll as they drift. Each one seeks the terrain under its final position.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 tint;
varying vec3 seed;
varying float warmth;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id+f.z,6.87));
 float b=random2(vec2(id,83.3));
 float c=random2(vec2(id,16.43));
 float d=random2(vec2(id,19.82));
 float x=(a*2.-1.)*1.09;
 float delay=-.107+2.39*d;
 float duration=1.46+c*.85;
 float u=unit((f.x-delay)/duration);
 float drifting=1.-smoothstep(.82,1.,u);
 float w=smoothstep(.0,.19,u)*(1.-smoothstep(f.w-.84-.46*c,f.w,f.x));
 float speed=(6.27+7.21*b)*u;
 float yaw=TAU*a+sin(speed)*2.39+u*4.72;
 float angle=(1.09-1.86*u+.94*sin(speed-TAU*a))*drifting;
 float roll=(.84+TAU*b+speed*1.61)*drifting;
 vec3 heading=vec3(cos(yaw),.0,sin(yaw));
 vec3 up=vec3(.0,1.,.0);
 vec3 direction=heading*cos(angle)+up*sin(angle);
 vec3 side=cross(heading,up);
 vec3 lift=cross(side,direction);
 vec3 across=cos(roll)*side+sin(roll)*lift;
 float lengthwise=.023+.126*b*b*b;
 vec3 hub=vec3(x*(1.+.31*u)+.144*sin(speed)*u,.0,-.17+.92*u*c+.143*cos(speed)*u);
 vec2 where=(MODEL_MATRIX*vec4(hub,1.)).xz;
 hub.y=(terrain_at(where)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[0].xyz)+.005;
 hub.y+=unit(1.-u)*(.443+.46*abs(x)+.057*sin(yaw+6.3*u));
 float width=.137*shape(UV.x);
 vec3 curve=cross(direction,across)*(.128*sin(UV.x*PI)+.058*abs(UV.y-.5));
 VERTEX=hub+lengthwise*w*(direction*(UV.x-.5)+across*width*(UV.y*2.-1.)+curve);
 tint=COLOR.rgb*(.36+.67*drifting);
 seed=vec3(a,c,d);
 warmth=.61*drifting;
}
void fragment(){
 ALBEDO=tint*feather(UV,seed,warmth);
}
