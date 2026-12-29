// Shattered armour and blood take the exact same short parabolas forward and back.
shader_type spatial;
render_mode fog_disabled,unshaded,blend_mix,cull_disabled,shadows_disabled,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
varying vec4 silver;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.y;
 float a=random2(vec2(4.72,j));
 float b=random2(vec2(j,7.14));
 float u=random2(vec2(3.67,j));
 float t=f.x;
 float phi=j*2.3999;
 float s=length(MODEL_MATRIX[0].xyz);
 float v=1.-exp(-4.17*t);
 vec3 dir=vec3(cos(phi),.173+b*1.14,sin(phi));
 vec3 p=MODEL_MATRIX[3].xyz+dir*(.19+.691*a)*s*v;
 p.y-=4.91*t*t;
 float steel=step(.724,u);
 float roll=t*(7.46+8.*a)+b*7.;
 vec2 axis=vec2(sin(roll),cos(roll));
 vec4 at=VIEW_MATRIX*vec4(p,1.);
 float size=.021+.081*a*a+.179*steel*b;
 at.xy+=(VERTEX.x*axis+vec2(-axis.y,axis.x)*VERTEX.y*(.17+.61*abs(sin(roll))))*size;
 POSITION=PROJECTION_MATRIX*at;
 vec3 red=vec3(1.36,.021,.036);
 vec3 metal=vec3(.213,.613,1.41)+vec3(1.88,1.57,.614)*pow(abs(sin(roll)),11.);
 silver=vec4(COLOR.rgb*mix(red,metal,steel),smoothstep(.0,.031,t));
}
void fragment(){
 vec2 q=abs(UV-.5);
 ALBEDO=silver.rgb;
 ALPHA=silver.a*(1.-smoothstep(.41,.523,q.y+q.x*.774));
}
