// The hot core ends before the streak peels apart into turbulent ash or sap.
shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform sampler2D terrain;
varying vec4 fx;
varying vec2 uv;
void vertex(){
 fx=INSTANCE_CUSTOM;
 uv=vec2(VERTEX.x,.5+.5*VERTEX.z);
 float u=clamp(uv.y,.0,1.);
 float f=sin(fx.z+u*6.-fx.y*13.);
 VERTEX.x=VERTEX.x*(.46+.44*sin(u*PI)+.21*f)+u*f*.21;
}
void fragment(){
 float y=clamp(uv.y,0.,1.);
 float x=uv.x;
 float n=turbulence(vec2(x*2.4,y*4.9-fx.y*7.1)+fx.z);
 float f=grain(vec2(x*11.,y*18.-fx.y*14.)+fx.z);
 float body=clamp(1.-abs(x)+.87*(n-.5)+.41*(f-.5)-y*.52,0.,1.);
 float core=pow(body,2.8);
 float visible=smoothstep(.0,.11,y)*(1.-smoothstep(.61,.98,y))*(1.-smoothstep(.73,1.,abs(x)));
 ALBEDO=fx.x<.5?heat(.14+.75*body):mix(vec3(.17,.001,.003),vec3(1.8,.065,.044),body);
 ALPHA=clamp(fx.w*visible*(core+.34*body),0.,1.);
}
