// Both mesh levels and the distant needle cards use the same trunk pivot and wind phase.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
uniform sampler2D pine : source_color,filter_linear_mipmap_anisotropic,repeat_disable;
uniform float seconds;
varying vec2 base;
varying float bare;
varying float height;
varying float face;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 bare=INSTANCE_CUSTOM.r;
 height=smoothstep(.9,5.73,VERTEX.y);
 face=NORMAL.y;
 float w=sin(seconds*1.91+base.x*.51+base.y*.72)+.4*sin(seconds*3.1+base.x);
 VERTEX.xz+=vec2(.036,.016)*w*height;
}
void fragment(){
 float vis=shade(base);
 if(vis<.02)discard;
 vec3 c=texture(pine,UV).rgb;
 float brightness=dot(c,vec3(.24,.63,.13));
 c=mix(vec3(brightness),c,.71)*mix(.51,.87,height);
 c=mix(c,c.rrr*vec3(1.36,1.04,.61),.83*bare);
 if(tundra)c=mix(c,vec3(.38,.49,.59),smoothstep(.27,.94,face)*(.36+.54*height));
 ALBEDO=c*vis;
 ROUGHNESS=.94;
 SPECULAR=.16;
}
