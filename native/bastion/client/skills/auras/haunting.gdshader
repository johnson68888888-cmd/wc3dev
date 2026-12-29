// Keep the reaching hands and head of the ghoul. The hips and legs lose their shape into a curling mist.
shader_type spatial;
render_mode unshaded,cull_back,depth_draw_never,shadows_disabled,blend_premul_alpha;
#include "res://skills/fibre.gdshaderinc"
#include "res://deeds/frames.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 point;
varying vec3 tint;
varying vec3 fog;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 int i=int(f.x);
 int id=VERTEX_ID;
 vec3 p=mix(frame(id,i).xyz,frame(id,i+1).xyz,fract(f.x));
 point=p;
 float fade=1.-smoothstep(.201,.794,p.y);
 float w=fade*fade;
 p.x=p.x*(1.-.59*fade)-w*.31+.053*sin(p.y*4.7+f.y*3.1)*fade;
 p.z-=w*.66;
 p.y+=w*.38;
 VERTEX=p;
 tint=COLOR.rgb;
 fog=vec3(f.y,f.z,f.w);
}

void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),1.47);
 float skin=dot(texture(paint,UV).rgb,vec3(.47,.39,.14));
 float swirl=field(point*3.73+vec3(fog.z,0.,-1.22*fog.x));
 float solid=smoothstep(.241,.48,point.y*.39+swirl*.3-.131*(1.-fog.y));
 float fade=solid*fog.y*smoothstep(.39,.847,point.y);
 float edge=smoothstep(.31,.65,swirl)*rim;
 vec3 cold=vec3(.173,.033,.327)*(.19+.76*swirl);
 vec3 bright=vec3(1.36,.74,2.74)*(.19*rim+.39*edge+.93*skin);
 vec3 core=vec3(.46,.293,.96)*exp(-abs(point.y-1.12)*7.)*swirl;
 ALBEDO=tint*(cold+bright+core)*fade;
 ALPHA=fade*(.77+.217*rim);
}
