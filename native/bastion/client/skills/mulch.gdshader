// Torn soil and amber root fibres follow the terrain through germination and collapse.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,shadows_disabled,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 f;
varying vec3 tint;
varying vec4 at;
void vertex(){
 f=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 VERTEX.xz*=1.17;
 vec2 where=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(where)+.032-MODEL_MATRIX[3].y;
 at=vec4(where,VERTEX.xz);
}
void fragment(){
 float r=length(at.zw);
 if(r>1.16)discard;
 float n=surf(at.xy*1.83);
 float a=atan(at.z,at.w+.0001)*7.+n*3.9;
 float b=cloud(at.xy*12.3);
 float grain=cloud(at.xy*31.22+n);
 float w=sin(a+r*4.78)+.46*sin(14.*r-2.*a)+b*.57;
 float roots=pow(unit(1.-abs(w)),6.);
 float k=1.-smoothstep(.7,1.126,r+.23*(n-.52));
 float grow=smoothstep(-.61,.21,f.x+.26*(r-.67));
 float lock=exp(-abs(f.y)*3.);
 float pulse=pow(unit(1.-abs(n+.27*b-.57)*9.),3.);
 vec3 ground=mix(vec3(.007,.012,.003),vec3(.08,.026,.011),b*grain);
 vec3 sap=vec3(.039,.163,.032)*(.61*roots+.16*pulse)*(.73+.37*grain)*(1.+lock);
 ALBEDO=tint*(ground+sap);
 ALPHA=k*grow*unit(.58+roots+.24*b)*f.w;
}
