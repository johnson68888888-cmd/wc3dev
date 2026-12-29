// Gas blisters extrude from the pool, then the hemispherical skin pops up in broken strands.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 info;
varying vec3 hue;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.w;
 float a=random2(vec2(j,1.961));
 float b=random2(vec2(j,4.846));
 float c=random2(vec2(j,8.217));
 float phi=TAU*j*.61803399;
 float d=.93*sqrt(a);
 vec2 point=d*vec2(cos(phi),sin(phi));
 float u=fract(c*4.37+f.x*(.43+.87*b));
 float size=(.009+.066*b*b*b)*smoothstep(.01,.76,u)*smoothstep(d,d+.063,f.y);
 float burst=smoothstep(.793,1.,u);
 float s=UV.x*TAU;
 float h=UV.y*1.71;
 vec2 rim=vec2(cos(s),sin(s))*sin(h);
 vec3 off=vec3(rim.x,cos(h),rim.y);
 vec2 at=(MODEL_MATRIX*vec4(point.x,.0,point.y,1.)).xz;
 float level=(terrain_at(at)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[0].xyz);
 vec3 pos=vec3(point.x,level+.019,point.y);
 pos+=size*off*(1.+.91*burst);
 pos.y+=size*burst*(1.91+.67*sin(8.*s));
 VERTEX=pos;
 info=vec4(u,burst,b,f.z);
 hue=COLOR.rgb;
}
void fragment(){
 vec3 normal=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float rim=pow(unit(1.-abs(dot(normal,VIEW))),2.);
 float line=pow(unit(abs(dot(normal,normalize(vec3(.36,.59,.76))))),23.);
 float flow=surf(vec2(UV.x*5.7,UV.y*1.78+info.z));
 vec3 body=mix(vec3(.02,.177,.048),vec3(.529,1.51,.073),rim+.21*flow);
 ALBEDO=hue*(body+vec3(1.74,1.87,1.)*line);
 ALPHA=(.57+rim*.34)*info.w*smoothstep(info.y,info.y+.14,flow);
}
