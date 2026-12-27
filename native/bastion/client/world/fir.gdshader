shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
uniform sampler2D fir : filter_linear_mipmap,repeat_disable;
uniform float seconds;
varying vec2 base;
varying float bare;
varying float high;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 bare=INSTANCE_CUSTOM.r;
 high=smoothstep(1.,6.,VERTEX.y);
 float w=sin(seconds*1.91+base.x*.51+base.y*.72)+.4*sin(seconds*3.1+base.x);
 VERTEX.xz+=vec2(.036,.016)*w*high;
}
void fragment(){
 vec4 c=texture(fir,UV);
 float fog=shade(base);
 ALPHA_SCISSOR_THRESHOLD=.38;
 ALPHA=c.a*step(.022,fog);
 vec3 needles=c.rgb*c.rgb*vec3(.55,.71,.66)*mix(.49,1.08,UV.x);
 needles=mix(needles,needles.rrr*vec3(.78,.61,.46),bare*.83);
 if(tundra)needles=mix(needles,vec3(.57,.67,.83),.5*high*smoothstep(.11,.63,c.g));
 ALBEDO=needles*fog;
 EMISSION=c.rgb*vec3(.019,.037,.044)*fog;
 ROUGHNESS=.89;
}
