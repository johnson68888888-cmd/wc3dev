// The white-hot point leads each hairline of orange metal to its landing spot.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 iron;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float n=random2(vec2(fx.y,id));
 float u=UV.x;
 float lead=1.-step(.5,id);
 float spread=.088*(1.-lead)*smoothstep(.0,.31,u)+u*.34;
 vec4 eye=MODELVIEW_MATRIX*vec4((n-.5)*spread,u*(.7+n*1.6),0.,1.);
 eye.x+=(UV.y-.5)*(.025+.021*lead)*(1.-u*u);
 POSITION=PROJECTION_MATRIX*eye;
 iron=vec3(n,lead,fx.x);
}
void fragment(){
 float grain=cloud(vec2(UV.x*7.,iron.x));
 float core=1.-smoothstep(.0,.46,abs(UV.y-.5));
 float tip=(1.-smoothstep(.0,.085,UV.x))*(.49+.51*iron.y);
 float thread=core*(.46+.54*iron.y)*(.57+.68*grain);
 ALBEDO=mix(vec3(1.03,.166,.016),vec3(1.93,.87,.165),tip);
 float edge=1.-smoothstep(.14,.51,abs(UV.y-.5));
 ALPHA=(1.-UV.x)*smoothstep(.0,.18,iron.z)*max(thread,tip*edge);
}
