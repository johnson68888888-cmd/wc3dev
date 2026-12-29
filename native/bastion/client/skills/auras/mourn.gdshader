// Remnants stream from each spirit's waist, curling back towards the same orbit and tearing apart in the draught.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_premul_alpha,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 flow;
varying vec3 dye;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id+.7,f.w+.39));
 float b=random2(vec2(id*.34,f.w+7.3));
 float phase=a*TAU+f.y*2.041+f.w*.731;
 float u=UV.x;
 float s=u*(.91+.946*b);
 float w=UV.y*2.-1.;
 float angle=phase+2.91*s+.78*sin(7.31*u+phase);
 float taper=1.-.71*u;
 float flutter=vl(vec2(u*2.19-f.y*2.73,7.*b+id));
 vec3 p=vec3(-.471*s*s,.712+.19*s-.289*s*s,-1.249*s+.259);
 p+=vec3(cos(angle),sin(angle),.0)*(.111+.341*a+.247*w)*taper;
 p.y+=s*.464*(flutter-.5)+.119*sin(9.33*u-1.71*f.y+a)*u;
 p.x+=.047*s*cos(angle+7.3*u-f.y*2.271);
 VERTEX=p;
 flow=vec4(a,b,f.z,f.y);
 dye=COLOR.rgb;
}

void fragment(){
 float v=abs(UV.y*2.-1.);
 vec2 st=vec2(UV.x*3.4-flow.w*1.79+19.21*flow.x,UV.y*1.07+67.43*flow.y);
 float soft=surf(st);
 float fine=surf(st*3.61+soft);
 float ridge=exp(-abs(.553-fine-.139*(soft-.61))*17.);
 float mask=windowed(UV.x,.26)*windowed(UV.y,.31)*(1.-smoothstep(.27,.99,UV.x));
 float cloudiness=smoothstep(.0,.597,soft+.37*fine-.337-.257*v);
 float alpha=mask*flow.z*cloudiness;
 vec3 violet=mix(vec3(.031,.004,.169),vec3(.731,.18,2.173),pow(cloudiness,1.63));
 violet+=vec3(.271,.537,2.071)*ridge*cloudiness*(.37+.44*flow.x);
 ALBEDO=dye*violet*alpha*.386;
 ALPHA=.49*alpha;
}
