// Turbulent acid film following the ground. A refracted dark centre, streaming foam and a retreating residue.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform sampler2D beneath:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 f;
varying vec4 point;
varying vec3 tint;
void vertex(){
 f=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 vec2 here=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 point=vec4(VERTEX.xz,here);
 float r=length(VERTEX.xz);
 float height=vl(here*1.71+f.x*.947);
 float ripple=sin(53.*r-6.91*f.x+1.67*height);
 float edge=exp(-abs(r-f.y)*17.)*exp(-2.7*f.x);
 VERTEX.y=terrain_at(here)-MODEL_MATRIX[3].y+.036+(.128*height+.013*ripple+.29*edge)*f.z;
}
vec2 cell(vec2 p){
 vec2 cell_id=floor(p);
 vec2 d=fract(p)-.5;
 float v=random2(cell_id);
 float stage=fract(f.x*(.57+v*.91)+v*8.42);
 float dist=length(d+.126*vec2(cos(v*23.5),sin(17.3*v)));
 float curl=exp(-abs(dist-.41*stage)*67.)*windowed(stage,.37);
 return vec2(curl,exp(-dist*14.)*v);
}
void fragment(){
 vec2 at=point.zw;
 float r=length(point.xy);
 if(r>1.||r>f.y+.031)discard;
 vec2 p=point.xy;
 float t=f.x;
 float g=surf(at*.49+f.w*.019);
 float a=cloud(at*2.93);
 vec2 current=vec2(p.y,-p.x)*.23+vec2(.17,-.09);
 vec2 flow=at+(g-.5)*.364+.063*a+current*sin(t*.87);
 float wave=surf(flow*.58-current*t*.57);
 float n=cloud(flow*2.76+wave*.42-current*t*1.16);
 float front=r+.168*(g-.387)+.082*(a-.4);
 float fresh=1.-smoothstep(f.y-.06,f.y+.021,front);
 float edge=exp(-abs(front-f.y)*46.);
 float ripple=sin(r*34.-t*7.31+wave*11.);
 vec2 froth=cell(flow*1.127)+.27*cell(at*4.8);
 vec2 slope=vec2(dFdx(n+wave),dFdy(n+wave));
 vec3 ground=texture(beneath,clamp(SCREEN_UV+slope*f.z*.071,.0,1.)).rgb;
 float lode=abs(wave+.162*n+.041*ripple-.713);
 float slip=exp(-lode*37.)*smoothstep(.37,.65,n+.044*g);
 float shine=pow(unit(.17+wave*.65+.23*ripple+n*.31),13.);
 float bubbles=.53*froth.x+.371*froth.y+slip*.76;
 vec3 base=mix(vec3(.002,.022,.024),vec3(.061,.257,.021),smoothstep(.37,.722,wave));
 vec3 toxin=base+.195*ground+vec3(.427,1.17,.043)*(bubbles+.021*ripple+.71*edge);
 toxin+=vec3(.69,1.42,.276)*shine*(.26+.77*g);
 vec3 dry=vec3(.064,.073,.026)*(.42+n+g)+.16*ground;
 ALBEDO=tint*mix(dry,max(vec3(.0),toxin),smoothstep(.0,.66,f.z));
 ALPHA=fresh*smoothstep(.0,.27,f.z)*(.937-.116*g);
}
