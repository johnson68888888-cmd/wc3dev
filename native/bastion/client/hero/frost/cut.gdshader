// The cut of a blade of ice: a sharp white lip, clear blue behind it and splinters torn out of its inner side.
// Custom: age, life, seed, half its opening in radians.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
varying flat vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float a=(UV.x*2.-1.)*fx.w;
 float wide=.42*pow(max(0.,sin(PI*UV.x)),.7);
 float r=1.-wide*UV.y;
 VERTEX=vec3(sin(a)*r,.09*sin(a*2.+fx.z)*UV.y,cos(a)*r);
}
void fragment(){
 float u=fx.x/fx.y;
 float head=u*3.2;
 float swept=smoothstep(0.,.1,head-UV.x)*(1.-smoothstep(.45,1.5,head-UV.x-.35*(1.-UV.y)));
 float grain=surf(vec2(UV.x*9.+fx.z,UV.y*1.4-u));
 float splinter=ridges(vec2(UV.x*46.+UV.y*5.,UV.y*2.3+fx.z));
 float lip=exp(-UV.y*21.);
 float body=(1.-smoothstep(.1,1.,UV.y+(grain-.5)*.9))*smoothstep(.24,.7,splinter*.6+grain*.5);
 float k=swept*max(0.,sin(PI*UV.x));
 ALBEDO=(cold(1.6)*lip*1.7+cold(.2+body*.6)*body*.55)*k;
 ALPHA=clamp((body*.42+lip*.7)*k,0.,.85);
}
