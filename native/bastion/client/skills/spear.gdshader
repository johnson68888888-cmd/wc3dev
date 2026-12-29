// Cast mineral relief in moving ice. The central prongs remain visible through the spray.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D backdrop:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 fx;
varying vec3 dye;
varying vec3 local;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 if(abs(fx.x)>.1){
  float v=UV.y;
  float a=UV.x*TAU;
  float spread=.101*smoothstep(.0,.35,v)+.034*sin(v*PI)+.026-.006*v;
  float w=(.034-.017*v)*(1.-smoothstep(.69,1.,v));
  w*=.91+.22*sin(v*24.+fx.y*16.);
  VERTEX=vec3(fx.x*spread,.53+.734*v,.0)+vec3(sin(a),0.,cos(a))*w;
  NORMAL=normalize(vec3(sin(a),.23,cos(a)));
 }else{
  VERTEX.x*=.76;
 }
 local=VERTEX;
 VERTEX+=NORMAL*.009*(vl(VERTEX.xy*vec2(18.,6.)+vec2(.0,fx.y*5.))-.38);
}
void fragment(){
 float rim=pow(rim_light(VIEW,NORMAL),2.);
 vec2 p=local.xy*vec2(21.,4.5)+local.z*9.+vec2(.0,fx.y*5.2);
 float w=surf(p);
 float m=ridges(p*1.7+vec2(w*1.8,fx.y*3.));
 float relief=length(texture(paint,UV).rgb);
 vec3 ref=texture(backdrop,SCREEN_UV+NORMAL.xy*.027).rgb;
 vec3 ice=vec3(.011,.043,.071)*(.47+relief)+vec3(.056,.16,.21)*w;
 float shine=smoothstep(.63,.787,w)+.74*smoothstep(.93,1.,m);
 ALBEDO=(ice+ref*.41+vec3(.42,.65,.86)*(rim*.731+shine*.436))*dye;
 if(abs(fx.x)>.1)ALBEDO+=dye*vec3(.009,.033,.043);
 ALPHA=fx.w*unit(.618+.28*rim+.19*shine);
}
