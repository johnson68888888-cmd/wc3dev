// Spikes and crowns of ice standing in the ground. Custom: age, second it breaks, seed.
shader_type spatial;
render_mode cull_back;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ice.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D relief:hint_normal,filter_linear_mipmap_anisotropic;
uniform float top=1.6;
varying flat vec4 fx;
varying vec3 world;
varying float high;
void vertex(){
 fx=INSTANCE_CUSTOM;
 high=clamp(VERTEX.y/top,0.,1.);
 world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec3 skin=texture(paint,UV).rgb;
 float pale=dot(skin,vec3(.3,.5,.2));
 // Frozen dirt stays at the root.
 float clear=max(smoothstep(.08,.3,pale),smoothstep(.1,.34,high));
 NORMAL_MAP=texture(relief,UV).xyz;
 vec3 n=normalize(mat3(INV_VIEW_MATRIX)*NORMAL);
 vec3 way=normalize(world-CAMERA_POSITION_WORLD);
 // It flares as it breaks out and once more just before it bursts.
 float birth=exp(-fx.x*7.)+smoothstep(fx.y-.13,fx.y,fx.x)*.8;
 vec3 body,shine;
 float rough;
 glacier(world,way,n,fx.z,high,birth,pale,body,rough,shine);
 float foot=smoothstep(.2,0.,high);
 ALBEDO=mix(skin*.45,body,clear);
 ALBEDO=mix(ALBEDO,vec3(.5,.62,.7)*(.5+pale),foot*.5);
 ROUGHNESS=mix(.9,rough,clear);
 SPECULAR=.62;
 EMISSION=shine*clear*(1.-foot*.6);
 BACKLIGHT=vec3(.05,.2,.32)*high*clear;
}
