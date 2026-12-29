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
 float phase=a*TAU+f.y*2.41;
 float u=UV.x;
 float s=u*(.84+.94*b);
 float w=UV.y*2.-1.;
 float angle=phase+2.91*s;
 float taper=1.-.71*u;
 float flutter=vl(vec2(u*2.19-f.y*2.73,7.*b+id));
 vec3 p=vec3(-.41*s*s,.716+.21*s-.31*s*s,-1.29*s+.27);
 p+=vec3(cos(angle),sin(angle),.0)*(.076+.39*a+.239*w)*taper;
 p.y+=s*.24*(flutter-.5);
 VERTEX=p;
 flow=vec4(a,b,f.z,f.y);
 dye=COLOR.rgb;
}

void fragment(){
 float v=abs(UV.y*2.-1.);
 vec2 st=vec2(UV.x*3.4-flow.w*1.79+19.21*flow.x,UV.y*1.07+67.43*flow.y);
 float soft=surf(st);
 float fine=cloud(st*3.91+soft);
 float mask=windowed(UV.x,.26)*windowed(UV.y,.31)*(1.-smoothstep(.27,.99,UV.x));
 float cloudiness=smoothstep(.0,.48,soft+.31*fine-.31-.267*v);
 float alpha=mask*flow.z*cloudiness;
 vec3 violet=mix(vec3(.183,.029,.39),vec3(.91,.43,2.71),cloudiness*cloudiness);
 ALBEDO=dye*violet*alpha*.34;
 ALPHA=.379*alpha;
}
