// Meadow tufts of the web version: crossed strips from one painted sheet, lit like the ground they stand on.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
uniform sampler2D sheet : source_color,filter_linear_mipmap_anisotropic,repeat_disable;
uniform sampler2D paths : filter_linear,repeat_disable;
uniform sampler2D built : filter_nearest,repeat_disable;
uniform float paths_width=640.;
uniform vec2 plaza;
uniform vec2 keep;
uniform float seconds;
varying vec3 dye;
varying float kind;
varying float tip;
varying float seen;
void vertex(){
 vec2 at=MODEL_MATRIX[3].xz;
 dye=INSTANCE_CUSTOM.rgb;
 kind=INSTANCE_CUSTOM.a;
 tip=clamp(VERTEX.y/.32,0.,1.);
 seen=shade(at);
 float paved=textureLod(paths,(at-keep+plaza)/paths_width+.5,0.).b;
 float away=distance(at,CAMERA_POSITION_WORLD.xz);
 float stands=step(paved,.2)*step(textureLod(built,map_uv(at),0.).r,.5)*step(.03,seen);
 float gust=sin(seconds*1.7+at.x*.3+at.y*.2)+.5*sin(seconds*3.1+at.x*.7-at.y*.4);
 vec3 lean=vec3(.055,0.,.025)*gust*tip*tip;
 VERTEX=(VERTEX+transpose(mat3(MODEL_MATRIX))*lean)*stands;
}
void fragment(){
 vec4 c=texture(sheet,vec2((kind+UV.x)*.25,1.-UV.y));
 ALPHA_SCISSOR_THRESHOLD=.31;
 ALPHA=c.a;
 float value=dot(c.rgb,vec3(.25,.62,.13));
 vec3 leaf=mix(vec3(.045,.074,.025),vec3(.21,.278,.093),tip)*(value*1.36+.76)*dye;
 if(tundra)leaf=mix(leaf,vec3(.33,.4,.51),.55+.4*tip);
 ALBEDO=leaf*seen*(rainy?.8:1.);
 NORMAL=normalize((VIEW_MATRIX*vec4(0.,1.,0.,0.)).xyz);
 BACKLIGHT=leaf*.25*seen;
 ROUGHNESS=.9;
 SPECULAR=.1;
}
