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
 float seat=1.-smoothstep(.187,.796,fx.w);
 float above=smoothstep(.081,.219,local.y);
 float cap=.15+max(.0,local.y-.15)*.267;
 VERTEX.y=mix(local.y,cap,above*seat);
 VERTEX.x*=1.-.49*seat*above;
}
void fragment(){
 float u=.5-local.y;
 float fire=surf(local.xy*7.+vec2(0.,fx.x*2.1));
 float edge=fx.y*1.29-.076-u+.138*(fire-.5);
 if(edge<0.)discard;
 vec3 tex=texture(paint,UV).rgb;
 vec2 relief=texture(bump,UV).xy*2.-1.;
 NORMAL=visible_relief(VERTEX,normalize(NORMAL),VIEW,UV,relief*.7,.06);
 float blade=smoothstep(.274,.39,u);
 float line=1.-smoothstep(.0,.007,abs(local.x));
 float bevel=smoothstep(.022,.041,abs(local.x));
 float lead=1.-step(1.437,abs(fx.z));
 float king=step(27.,abs(fx.z));
 float strength=pow(unit(1.-abs(dot(normalize(NORMAL),VIEW))),2.73);
 float crest=exp(-abs(local.x+.016*sin(7.61*u))*184.);
 float gleam=pow(1.-unit(abs(dot(VIEW,NORMAL))),2.);
 float slide=.5+.5*cos(10.*u-4.2*fx.x+fx.z*.31);
 float pulse=.087+.51*pow(slide,6.)+.08*lead+.58*fx.w;
 vec3 silver=vec3(.027,.052,.113)+dot(tex,vec3(.41,.43,.16))*vec3(.261,.391,.566);
 float sheen=pow(unit(dot(normalize(NORMAL),normalize(VIEW+vec3(.49,.28,.65)))),21.);
 silver*=.491+.574*fire+.489*bevel;
 silver+=vec3(.62,.921,1.63)*(.614*sheen+strength*.421);
 vec3 hilt=tex*vec3(1.1,.697,.403)+vec3(.183,.096,.019);
 ALBEDO=mix(hilt,silver,blade);
 METALLIC=.68;
 ROUGHNESS=.366;
 SPECULAR=.151;
 float seam=blade*(line*.72+.371*bevel+.352*gleam+.167*fire+.49*crest*(lead+king));
 float spark=(1.-smoothstep(.0,.107,edge))*smoothstep(.08,.51,fx.y);
 vec3 arc=vec3(.124,1.182,2.62)*(seam*pulse+spark*.713);
 vec3 gold=vec3(1.51,.61,.193)*(.141+tex.r)*(.071+.617*gleam+.193*fx.w+.268*sheen);
 EMISSION=(arc+gold*(1.-blade)+.17*silver*blade)*tint;
}
