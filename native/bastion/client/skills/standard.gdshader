// The gate cloth turns on its crossbar. A travelling pressure wave pulls the fly taut before the silk rolls back.
shader_type spatial;
render_mode cull_disabled,unshaded;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/silk.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec2 coord;
varying vec3 accent;
varying vec4 f;
void vertex(){
 f=INSTANCE_CUSTOM;
 accent=COLOR.rgb;
 float u=.458-VERTEX.y;
 float y=VERTEX.z*1.981;
 coord=vec2(u,y);
 VERTEX=sail(u,y,VERTEX.x,f);
}
float emblem(vec2 p){
 p.x=abs(p.x);
 float a=length((p-vec2(.0,.053))*vec2(1.41,1.));
 float sun=(1.-smoothstep(.026,.033,a))+smoothstep(.041,.047,a)*(1.-smoothstep(.053,.059,a));
 float stem=abs(p.x-.041*(.87+4.1*p.y));
 float tip=smoothstep(-.196,-.127,p.y)*(1.-smoothstep(.006,.043,p.y));
 float marks=tip*(1.-smoothstep(.007,.017,stem));
 for(int i=0;i<4;i++){
  float k=float(i);
  float v=p.y-.062+.046*k-.737*(p.x-.112);
  float span=.217-.018*k;
  float plume=1.-smoothstep(.006,.013,abs(v)+.073*(p.x-.119));
  marks+=plume*smoothstep(.043,.075,p.x)*(1.-smoothstep(span-.047,span,p.x));
 }
 return unit(sun+marks);
}
void fragment(){
 float t=f.x;
 vec3 base=texture(paint,UV).rgb;
 vec2 p=coord;
 float n=cloud(p*11.71);
 float fray=(f.w-.39)*2.31-p.x-.37*(n-.46)-.136*sin(26.*p.y+f.x*3.);
 if(fray<0.)discard;
 vec3 normal=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float light=.48+.69*abs(dot(normal,normalize(vec3(.41,.71,.63))));
 float edge=abs(p.y);
 float lace=smoothstep(.207,.217,edge)+.7*exp(-abs(edge-.191)*267.);
 float rim=smoothstep(.228,.245,edge);
 float embroidery=emblem(p-vec2(.437,.0));
 float bar=1.-smoothstep(-.016,.011,p.x);
 float thread=(.94+.057*cos(p.y*1427.))*(1.-.09*cloud(p*74.));
 float metal=unit(embroidery+lace*(1.-rim)+bar+.31*smoothstep(.25,.41,base.g));
 vec3 scarlet=mix(vec3(.059,.001,.004),vec3(.634,.011,.014),n*.62+base.r*.58);
 vec3 gold=mix(vec3(.683,.219,.012),vec3(1.617,.847,.238),n+.27*light);
 vec3 silk=mix(scarlet,gold,metal)*light*thread;
 float pulse=exp(-abs(p.x-.73*f.x)*14.);
 float gilt=exp(-abs(p.x-.41-.227*sin(4.17*t)) * 23.);
 ALBEDO=vec3(2.73,.913,.041)*exp(-fray*29.)+accent*silk*(.921+.121*metal+.176*n+.73*pulse+.571*gilt*metal);
}
