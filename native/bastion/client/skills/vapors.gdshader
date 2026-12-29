// Low rolling sulphur gas. Hot pockets swell and advect slowly while the high wisps mix away.
shader_type spatial;
render_mode fog_disabled,unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 dye;
varying vec4 smoke;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.w;
 float a=random2(vec2(j,7.6));
 float b=random2(vec2(5.71,j));
 float c=random2(vec2(.531,j));
 float r=length(MODEL_MATRIX[0].xyz);
 float phi=2.39992*j;
 float u=fract(c+f.x*(.25+.41*b));
 float d=.859*sqrt(a);
 float weight=windowed(u,.281)*smoothstep(d,d+.14,f.y);
 float scale=r*(.217+.49*b*b)*(.62+.57*u);
 vec3 p=MODEL_MATRIX[3].xyz+vec3(cos(phi),.0,sin(phi))*d*r;
 p.x+=u*(.24+.59*b);
 p.z+=sin(u*5.76+j)*.31;
 p.y=terrain_at(p.xz)+.217+r*u*(.127+.402*b*b);
 vec4 view=VIEW_MATRIX*vec4(p,1.);
 view.xy+=VERTEX.xy*vec2(scale,scale*.897);
 smoke=vec4(u,j*.84,f.x,weight*f.z);
 POSITION=PROJECTION_MATRIX*view;
 dye=COLOR.rgb;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float d=length(p);
 if(d>1.)discard;
 vec2 flow=p*1.24+smoke.y+vec2(.27,-.39)*smoke.z;
 float m=surf(flow+.63*cloud(flow*2.38));
 float n=cloud(flow*2.37+5.*m-.34*smoke.z);
 ALBEDO=dye*mix(vec3(.008,.037,.039),vec3(.264,.682,.039),smoothstep(.31,.84,m*.73+.39*n));
 ALPHA=unit(.19+m*.94+n*.417-d)*smoke.w*(.183-.081*smoke.x)*(1.-smoothstep(.74,1.,d));
}
