// Ground with the sun on it: what is already there grows brighter and warmer, so grass stays grass and stone stays stone.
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
 float n=surf(at*.9+vec2(fx.y*.12,0.));
 float d=length(pos)+.3*(n-.5);
 float cover=1.-smoothstep(fx.w*.45,fx.w,d);
 vec3 under=min(texture(view,SCREEN_UV).rgb,vec3(1.2));
 // Half of what comes back is the colour of the sun itself, or grass would turn acid green.
 float gray=dot(under,vec3(.4,.45,.15));
 ALBEDO=mix(under,vec3(gray),.62)*1.45*dye*cover*cover*fx.x*(.5+1.*n);
 ALPHA=1.;
}
