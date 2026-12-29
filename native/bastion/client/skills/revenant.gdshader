// A walking shade crosses the meniscus, condenses into a corpse, then evaporates from the feet up.
shader_type spatial;
render_mode cull_disabled,blend_mix,depth_draw_never,unshaded,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int width;
uniform int rows;
varying vec3 tint;
varying vec4 effect;
varying vec3 body;
vec3 here(int i,int slot){
 return texelFetch(poses,ivec2(i%width,i/width+rows*slot),0).xyz;
}
void vertex(){
 effect=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 int slot=int(effect.x);
 body=mix(here(VERTEX_ID,slot),here(VERTEX_ID,slot+1),fract(effect.x));
 VERTEX=body;
}
void fragment(){
 float time=effect.y;
 vec3 skin=texture(paint,UV).rgb;
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float rim=pow(1.-unit(abs(dot(n,VIEW))),2.1);
 float film=field(body*4.3-vec3(.0,time*2.17,.0));
 float dissolve=film-.232+body.y*.31-.89*(1.-effect.z);
 float heat=pow(unit(1.-abs(dissolve)*5.),3.);
 float mask=smoothstep(-.06,.12,dissolve);
 vec3 flash=vec3(.061,1.52,.86)*(rim*(.41+.91*film)+heat*1.31+.059*film);
 vec3 skin_tone=skin*vec3(.49,.79,.88)+vec3(.024,.063,.046);
 ALBEDO=tint*(skin_tone+flash);
 ALPHA=mask*smoothstep(.01,.87,effect.z)*(.83+.14*film);
}
