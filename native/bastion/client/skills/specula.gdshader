// Fragments of an upright mirror open behind each attacker, split and collapse into the body.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D backdrop:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 tint;
varying vec3 face;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j+f.w,4.11));
 float b=random2(vec2(j+f.w,4.5));
 float c=random2(vec2(j,1.087));
 float u=UV.x;
 float v=UV.y*2.-1.;
 float t=f.x;
 float crack=smoothstep(-.09,.177,t);
 float fly=1.-exp(-4.71*max(.0,t-.013));
 float open=smoothstep(-.343,-.109,t-.043*a);
 float phi=j*2.39996+.71*f.z+.164*t;
 vec2 ray=vec2(cos(phi),sin(phi));
 float scale=(.47+.577*a)*open;
 float offset=(.089+.413*c)*scale;
 float height=(.194+.831*b*b)*scale;
 float r=offset+u*height;
 float width=(.043+.236*a*a)*(1.-.54*crack)*r;
 float spin=.37*(b-.5)+(.31+2.27*a)*fly;
 float depth=sin(phi*3.17+t*1.7);
 vec2 h=ray*(r+fly*(.31+.82*a))*(1.-.39*fly);
 h+=vec2(-ray.y,ray.x)*cos(spin)*v*width*min(1.-u,u*1.43);
 h.y+=.137*sin(phi+u*1.47)+.19*crack-.641*fly*fly;
 vec3 p=vec3(h.x*.927+h.y*.103,1.031+h.y*1.171,-.09-.42*fly);
 p.z+=depth*(.31+.67*fly)+v*width*sin(spin)+u*.19;
 VERTEX=p;
 face=vec3(depth+spin,c,a);
 tint=vec4(COLOR.rgb,f.y*open*(1.-smoothstep(.027,.432+.147*b,t)));
}
void fragment(){
 float u=UV.x;
 float x=abs(UV.y*2.-1.);
 vec2 tilt=vec2(.033*face.x,.04*(face.z-.5));
 vec3 scene=texture(backdrop,clamp(SCREEN_UV+tilt,.0,1.)).rgb;
 float glint=exp(-abs(sin(face.x+face.y*4.8)+u*.23)*26.);
 float bevel=smoothstep(.746,.973,x)+exp(-x*16.)*.33;
 float bright=smoothstep(.31,.85,face.y);
 ALBEDO=.73*scene+tint.rgb*(.019+.531*bevel+1.46*glint+.078*bright);
 ALBEDO+=vec3(.42,.69,.98)*glint;
 ALPHA=tint.w*(.165+.63*bevel+.216*bright+.316*glint);
}
