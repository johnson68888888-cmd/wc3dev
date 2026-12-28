// Ground with the sun on it: what is there grows brighter by the same share in every colour, and a little cream is laid
// over it. Grass keeps its green, stone its grey.
// fx: strength, age, seed, how far the light has spread.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform sampler2D view:hint_screen_texture,filter_linear,repeat_disable;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
varying flat vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 pos=VERTEX.xz;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.05-MODEL_MATRIX[3].y;
}
void fragment(){
 float n=surf(at*.7+vec2(fx.y*.12,0.)+fx.z);
 float d=length(pos)+.36*(n-.5);
 float cover=1.-smoothstep(fx.w*.1,fx.w,d);
 vec3 under=min(texture(view,SCREEN_UV).rgb,vec3(1.));
 float gray=dot(under,vec3(.4,.45,.15));
 float green=smoothstep(.0,.06,under.g-under.r);
 vec3 warm=mix(dye,vec3(dot(dye,vec3(.33)))*vec3(1.,1.,1.05),green);
 ALBEDO=(under*.85+gray*.35)*warm*cover*cover*fx.x*(.6+.8*n);
 ALPHA=1.;
}
