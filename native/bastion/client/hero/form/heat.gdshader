// The air over a burning hero bends what stands behind it. Basis: width, height. fx: strength, seed.
shader_type spatial;
render_mode unshaded,blend_mix,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D scene:hint_screen_texture,filter_linear,repeat_disable;
uniform sampler2D behind:hint_depth_texture,filter_nearest,repeat_disable;
uniform float clock;
varying float power;
varying vec3 view;
void vertex(){
 power=INSTANCE_CUSTOM.x;
 vec3 foot=MODEL_MATRIX[3].xyz;
 vec3 way=foot-CAMERA_POSITION_WORLD;
 vec3 side=normalize(vec3(way.z,0.,-way.x));
 // Behind him, or it would bend his own body.
 vec3 across=side*(UV.x*2.-1.)*length(MODEL_MATRIX[0].xyz);
 vec3 p=foot+across+vec3(0.,(1.-UV.y)*length(MODEL_MATRIX[1].xyz),0.)+normalize(vec3(way.x,0.,way.z))*.55;
 vec4 v=VIEW_MATRIX*vec4(p,1.);
 view=v.xyz;
 POSITION=PROJECTION_MATRIX*v;
}
void fragment(){
 vec2 q=UV*2.-1.;
 float mask=smoothstep(1.,.35,abs(q.x))*smoothstep(0.,.25,UV.y)*smoothstep(1.,.75,UV.y)*power;
 vec2 n=vec2(cloud(vec2(UV.x*9.,UV.y*7.+clock*2.1)),cloud(vec2(UV.x*8.+5.,UV.y*6.+clock*1.7)))-.5;
 vec2 at=SCREEN_UV+n*mask*vec2(.011,.007);
 // Nothing that stands before the hot air is drawn into it.
 vec4 there=view_depth(INV_PROJECTION_MATRIX,at,textureLod(behind,at,0.).r);
 if(there.z/there.w>view.z)at=SCREEN_UV;
 ALBEDO=textureLod(scene,at,0.).rgb;
 ALPHA=smoothstep(0.,.15,mask);
}
