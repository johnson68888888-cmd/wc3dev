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
 float a=random2(vec2(j,4.1));
 float b=random2(vec2(j+f.w,4.5));
 float c=random2(vec2(j,1.087));
 float u=UV.x;
 float v=UV.y*2.-1.;
 float t=f.x;
 float strike=smoothstep(-.09,.41,t);
 float phi=j*2.39996+f.z+.29*t;
 float x=cos(phi);
 float h=sin(phi);
 float r=.59+.347*a+.393*strike;
 float high=(.188+.687*b*b)*(1.-.47*strike);
 float w=.061+.152*c*c;
 float depth=sin(phi*6.43+strike*3.41+.46*t);
 vec3 p=vec3(x*r,.986+h*r,-.213-.64*c+.06*sin(t*4.319+j));
 float offset=(u-.41)*high;
 p+=vec3(.21*x+.63*strike*depth,1.,depth*.67)*offset;
 p+=vec3(.86,-.24*x,.49*depth)*v*w*min(1.-u,u*1.39);
 p.y-=strike*.37*a;
 p.z-=.91*strike;
 VERTEX=p;
 face=vec3(depth,c,a);
 tint=vec4(COLOR.rgb,f.y*(1.-smoothstep(.172,.729,t)));
}
void fragment(){
 float u=UV.x;
 float x=abs(UV.y*2.-1.);
 vec2 tilt=vec2(.07*face.x,.028*sign(UV.y-.5))*(.21+.73*face.y);
 vec3 scene=texture(backdrop,clamp(SCREEN_UV+tilt,.0,1.)).rgb;
 float glint=exp(-abs(face.x-u+.47)*17.);
 float bevel=smoothstep(.71,.961,x)+exp(-x*14.)*.36;
 ALBEDO=.72*scene+tint.rgb*(.097+.733*bevel+1.29*glint+.27*face.z);
 ALPHA=tint.w*(.32+.47*bevel+.2*glint);
}
