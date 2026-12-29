// Iron jackets with powder spilling through hot fissures around the fuse.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/furnace.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 local;
varying vec3 dye;
varying vec4 f;
void vertex(){
 f=INSTANCE_CUSTOM;
 local=VERTEX;
 dye=COLOR.rgb;
}
void fragment(){
 vec3 base=texture(paint,UV).rgb;
 float ridge=pow(unit(1.-abs(abs(local.y)-.217)*47.),.57);
 float rim=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.3);
 float n=field(local*8.14);
 float seam=exp(-abs(n-.521)*71.);
 float charge=smoothstep(-.72,.0,f.y);
 float burning=base.r*.477+.467*seam+smoothstep(.31,.47,local.y)+.26*charge;
 ALBEDO=vec3(.11,.103,.089)*(.41+n)+vec3(.68,.38,.117)*ridge;
 EMISSION=dye*(coals(burning)*(.78+.77*charge)+vec3(.843,.247,.063)*rim);
 METALLIC=.876;
 ROUGHNESS=.286;
}
