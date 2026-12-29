// The verdict blade keeps its textured hilt. A line of light runs along its bevel and into the tip.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://two_sided.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bump:hint_normal,filter_linear_mipmap_anisotropic;
varying vec3 local;
varying flat vec4 fx;
varying vec3 tint;
void vertex(){
 local=VERTEX;
 fx=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
}
void fragment(){
 float u=.5-local.y;
 float fire=surf(local.xy*7.+vec2(0.,fx.x*2.1));
 float edge=fx.y*1.4-.21-u+.25*(fire-.5);
 if(edge<0.)discard;
 vec3 tex=texture(paint,UV).rgb;
 vec2 relief=texture(bump,UV).xy*2.-1.;
 NORMAL=visible_relief(VERTEX,normalize(NORMAL),VIEW,UV,relief*.7,.06);
 float blade=smoothstep(.274,.39,u);
 float line=1.-smoothstep(.0,.007,abs(local.x));
 float bevel=smoothstep(.027,.041,abs(local.x));
 float gleam=pow(1.-unit(abs(dot(VIEW,NORMAL))),2.);
 float slide=.5+.5*cos(10.*u-4.2*fx.x+fx.z*.31);
 float pulse=.24+pow(slide,5.)+fx.w;
 vec3 silver=vec3(.061,.129,.234)+dot(tex,vec3(.41,.43,.16))*vec3(.5,.74,1.);
 vec3 hilt=tex*vec3(1.1,.697,.403)+vec3(.21,.117,.027);
 ALBEDO=mix(hilt,silver,blade);
 METALLIC=.76;
 ROUGHNESS=.254;
 float seam=blade*(line*.63+.321*bevel+.35*gleam+.269*fire);
 float spark=1.-smoothstep(.0,.17,edge);
 vec3 arc=vec3(.124,1.346,2.62)*(seam*pulse+spark*1.71);
 vec3 gold=vec3(1.72,.871,.179)*(.27+tex.r)*(.281+gleam+.237*fx.w);
 EMISSION=(arc+gold*(1.-blade)+.17*silver*blade)*tint;
}
