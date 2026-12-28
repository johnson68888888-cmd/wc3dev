// Earth beaten into the air: many small lit clots of dust that roll outwards, slow down, thin and settle.
// Axes: metres it reaches, metres it rises. Custom: age, seconds it lasts, seed, share of the reach it starts from.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec4 dye;
varying vec4 look;
varying vec2 px;
varying float over;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.83;
 float a=random2(vec2(id,.61)),b=random2(vec2(id,1.93)),c=random2(vec2(id,4.37)),d=random2(vec2(id,8.11));
 float R=length(MODEL_MATRIX[0].xyz),H=length(MODEL_MATRIX[1].xyz);
 float own=fx.x-.07*d;
 float life=fx.y*(.55+.45*c);
 float u=own/life;
 float go=1.-exp(-3.6*own/fx.y);
 // Clots leave in tongues, so the edge of the cloud is ragged.
 float angle=TAU*(VERTEX.z*.61803+.05*a);
 float tongue=mix(.3,1.5,smoothstep(.3,.7,broad(vec2(angle*2.546,fx.z*1.7))));
 float r=mix(fx.w,1.,go*(.25+.75*b)*tongue);
 float rise=(.12+c*c*.95)*(1.-exp(-6.*u))*(1.-.35*u);
 vec3 at=MODEL_MATRIX[3].xyz+vec3(sin(angle)*r*R,0.,cos(angle)*r*R);
 at.y=textureLod(terrain,at.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 over=rise*H+.14;
 at.y+=over;
 vec4 eye=VIEW_MATRIX*vec4(at,1.);
 float size=(.26+.4*a*a+(.4+.75*b*b)*go)*clamp(.45+.13*R,.55,1.35);
 if(own<=0.||u>=1.)size=0.;
 float roll=(b-.5)*own*1.7;
 eye.xy+=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)))*(VERTEX.xy*size*vec2(1.5,1.));
 POSITION=PROJECTION_MATRIX*eye;
 px=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)))*VERTEX.xy*2.;
 dye=COLOR;
 look=vec4(id*7.31,u,own,c);
}
void fragment(){
 float d=length(px);
 float n=surf(px*1.5+look.x-look.z*.35);
 float m=surf(px*3.7+look.x*1.7+n*1.1);
 float thick=1.-d+.95*(n-.5)+.4*(m-.5);
 float a=smoothstep(.1,.74,thick)*(1.-smoothstep(.62,1.,d));
 // Light from above on the swell of every clot, shade beneath.
 float light=unit(.52+.34*px.y+.9*(n-.5)+.55*(m-.5));
 float k=a*dye.a*smoothstep(0.,.1,look.y)*pow(1.-look.y,1.3)*.2;
 ALBEDO=dye.rgb*mix(.3,1.45,light)*(1.-.72*dusk)*k;
 ALPHA=k;
}
