// Soft scattering in dust around a bright source. Its position is still depth tested.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 fx;
varying vec3 pos;
varying float scale_y;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec4 p=MODELVIEW_MATRIX[3];
 p.xy+=VERTEX.xy*vec2(length(MODELVIEW_MATRIX[0].xyz),length(MODELVIEW_MATRIX[1].xyz));
 pos=(INV_VIEW_MATRIX*p).xyz;
 scale_y=length(MODELVIEW_MATRIX[1].xyz);
 POSITION=PROJECTION_MATRIX*p;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float d=length(p);
 float halo=pow(unit(1.-d),3.31);
 float bar=exp(-abs(p.y)*69.-abs(p.x)*3.2);
 float hot_spot=pow(unit(1.-d),9.2);
 ALBEDO=dye*fx.y*(heat(fx.x)*halo+hot(fx.x)*(.66*hot_spot+bar*fx.z));
 float floor_y=texture(terrain,pos.xz/float(textureSize(terrain,0).x)+.5).r;
 ALPHA=(1.-smoothstep(.69,1.,d))*smoothstep(.0,.108*scale_y,pos.y-floor_y);
}
