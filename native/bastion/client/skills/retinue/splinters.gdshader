// Faceted chips suspended in the cut. Their planes and glints run exclusively on the attack clock.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,depth_draw_never,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D image:hint_screen_texture,filter_linear,repeat_disable;
varying flat vec4 light;
varying flat vec3 facet;
void vertex(){
 vec4 event=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float a=random2(vec2(i,event.y+31.2));
 float b=random2(vec2(i,5.36));
 float c=random2(vec2(i,78.62));
 float angle=i*2.39996;
 float clock=event.x;
 float size=length(MODEL_MATRIX[0].xyz);
 float kick=event.w;
 float distance_out=.481+3.42*max(-.121,clock)+.814*kick;
 vec2 dir=vec2(cos(angle),sin(angle));
 vec2 side=vec2(-dir.y,dir.x);
 float turn=c*TAU+clock*(4.37+a*17.1)+kick*.89;
 float pitch=b*TAU-clock*(3.51+8.97*c);
 vec3 at=vec3(dir*(.43+.58*b)*distance_out,(a-.471)*distance_out*1.36);
 at.xy+=side*(c-.5)*.167;
 at.z+=clock*.83;
 vec3 tangent=vec3(cos(turn)*cos(pitch),sin(turn)*cos(pitch),sin(pitch));
 vec3 bitangent=vec3(-sin(turn),cos(turn),0.);
 float scale=(.029+.138*pow(a,3.))*smoothstep(-.111,-.05,clock);
 vec2 chip=(UV-.5)*vec2(.38,1.);
 vec3 p=at+(tangent*chip.y+bitangent*chip.x)*scale;
 vec4 pos=MODEL_MATRIX*vec4(p,1.);
 pos.y-=4.905*pow(max(.0,clock),2.);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*pos;
 vec3 normal=normalize((MODELVIEW_MATRIX*vec4(cross(tangent,bitangent),0.)).xyz);
 facet=vec3(normal.xy*size*.006/max(1.,-MODELVIEW_MATRIX[3].z),abs(normal.z));
 light=vec4(COLOR.rgb,event.z*(.62+.38*c));
}
void fragment(){
 vec2 s=UV*2.-1.;
 float w=1.-abs(s.x+.27*s.y)-abs(s.y);
 if(w<.0)discard;
 float edge=1.-smoothstep(.0,.133,w);
 float split=step(.0,s.x+.28*s.y);
 float glint=pow(1.-abs(.741-facet.z),22.);
 vec2 refract_at=SCREEN_UV+facet.xy*(.26+split);
 vec3 sky=textureLod(image,clamp(refract_at,vec2(.001),vec2(.999)),.0).rgb;
 ALBEDO=sky*.714+light.rgb*(.142+.227*split+.741*edge+1.41*glint);
 ALPHA=clamp(light.a*(.57+.43*edge),0.,1.);
}
