// Only the nocked point catches the light. A few hot specks close on it before release.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://noise.gdshaderinc"
varying vec2 draw;
void vertex(){
 float id=VERTEX.z;
 float pull=INSTANCE_CUSTOM.x;
 float spark=step(.5,id);
 float seed=random2(vec2(id,INSTANCE_CUSTOM.y));
 float angle=TAU*(seed+.13*pull);
 vec2 outwards=vec2(cos(angle),sin(angle));
 float u=fract(seed+pull*1.47);
 vec4 eye=MODELVIEW_MATRIX[3];
 eye.xy+=outwards*(.031+.21*u*u)*spark;
 vec2 size=mix(vec2(.24+.14*pull),vec2(.046,.019),spark);
 eye.xy+=mat2(outwards,vec2(-outwards.y,outwards.x))*(VERTEX.xy*size);
 POSITION=PROJECTION_MATRIX*eye;
 draw=vec2(spark,smoothstep(.0,.35,pull)*mix(.59+.37*pull,sin(PI*u),spark));
}
void fragment(){
 float d=length(UV-.5)*2.;
 float core=1.-smoothstep(.0,.27,d);
 float haze=max(.0,1.-d);
 ALBEDO=mix(vec3(.95,.28,.022),vec3(1.57,.86,.23),max(core,draw.x));
 ALPHA=draw.y*mix(.48*haze*haze+.51*core,1.-smoothstep(.29,1.,d),draw.x);
}
