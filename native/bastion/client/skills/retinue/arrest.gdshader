// Shards use the attack clock, so even an airborne flake stops on the exact cut frame.
shader_type spatial;
render_mode cull_disabled,unshaded,shadows_disabled,depth_draw_never,blend_add;
#include "res://skills/fibre.gdshaderinc"
varying vec4 light;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float index=VERTEX.z;
 float a=random2(vec2(index,4.51+fx.z));
 float b=random2(vec2(index,1.16));
 float c=random2(vec2(index,8.67));
 float angle=index*2.39996;
 float u=fx.x;
 float r=.4+.62*b+u*(.62+b);
 vec3 stream=vec3((c-.54)*2.85,cos(angle)*r,sin(angle)*r);
 stream.x+=u*1.76;
 vec4 centre=MODELVIEW_MATRIX*vec4(stream,1.);
 float rot=6.28*c+u*(a*8.+4.);
 vec2 d=vec2(sin(rot),cos(rot));
 float spark=pow(a,8.);
 float scale=length(MODEL_MATRIX[0].xyz)*(.01+.062*spark);
 centre.xy+=scale*(d*.246*VERTEX.x+vec2(-d.y,d.x)*VERTEX.y);
 POSITION=PROJECTION_MATRIX*centre;
 light=vec4(COLOR.rgb*(.76+.83*c),fx.w*(.379+.94*spark+fx.y*.21));
}
void fragment(){
 vec2 p=UV-.5;
 if(abs(p.x)+abs(p.y)>.46)discard;
 ALBEDO=light.rgb*light.a*(.2+1.2*step(.03,p.x+p.y*.51));
 ALPHA=1.;
}
