// Both mesh levels and the distant needle cards use the same trunk pivot, palette and wind phase.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://world/foliage.gdshaderinc"
uniform sampler2D pine : source_color,filter_linear_mipmap_anisotropic,repeat_disable;
uniform float seconds;
uniform vec3 haze : source_color;
varying vec2 base;
varying float bare;
varying float height;
varying float face;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 bare=INSTANCE_CUSTOM.r;
 height=clamp(VERTEX.y/5.73,0.,1.);
 face=NORMAL.y;
 NORMAL=crown_normal(VERTEX,NORMAL);
 float w=sin(seconds*1.91+base.x*.51+base.y*.72)+.4*sin(seconds*3.1+base.x);
 VERTEX.xz+=vec2(.036,.016)*w*smoothstep(.15,1.,height);
}
void fragment(){
 float vis=shade(base);
 if(vis<.02)discard;
 if(!FRONT_FACING)NORMAL=-NORMAL;
 vec3 c=texture(pine,UV).rgb;
 float brightness=dot(c,vec3(.24,.63,.13));
 float bark=smoothstep(.02,.09,c.r-c.g);
 vec3 ink=needles(smoothstep(.02,.3,brightness),base,height,bare);
 ink=mix(ink,c*vec3(.62,.55,.5),bark*.8);
 if(tundra)ink=mix(ink,vec3(.29,.37,.46),smoothstep(.34,.92,face+.5*(smoothstep(.02,.3,brightness)-.5))*(.3+.5*height));
 // The forest beyond the border recedes with the land.
 float remote=smoothstep(0.,72.,max(abs(base.x),abs(base.y))-span*.5);
 ALBEDO=ink*vis*(1.-remote);
 EMISSION=haze*remote;
 ROUGHNESS=.93;
 SPECULAR=.14;
}
