// A refractive pressure edge blows a thin broken lip of dust along the terrain.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled,unshaded;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform sampler2D screen:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 f;
varying vec3 tone;
varying vec2 spot;
void vertex(){
 f=INSTANCE_CUSTOM;
 tone=COLOR.rgb;
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(spot)-MODEL_MATRIX[3].y+.113;
}
void fragment(){
 vec2 p=2.*UV-1.;
 float n=surf(spot*2.+f.y);
 float r=length(p);
 float x=r+.069*(n-.43)-1.+exp(-4.14*f.x);
 if(abs(x)>.287)discard;
 float edge=exp(-abs(x)*19.);
 float k=(1.-smoothstep(.164,.657,f.x))*(1.-smoothstep(.79,1.,r));
 vec3 background=texture(screen,clamp(SCREEN_UV+p*.061*edge*k,.0,1.)).rgb;
 ALBEDO=background+tone*vec3(.898,.506,.224)*edge*n*1.63;
 ALPHA=k*smoothstep(.0,.67,edge);
}
