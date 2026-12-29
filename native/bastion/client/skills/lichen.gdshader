// Branched burns radiate irregularly through standing water as the return stroke hits the ground.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 point;
varying vec4 f;
varying vec3 col;
void vertex(){
 f=INSTANCE_CUSTOM;
 col=COLOR.rgb;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.036-MODEL_MATRIX[3].y;
 point=vec4(at,VERTEX.xz);
}
void fragment(){
 vec2 p=point.zw;
 float r=length(p);
 if(r>1.)discard;
 float noise=surf(point.xy*3.93+f.z);
 float s=cloud(point.xy*12.3);
 float a=atan(p.y,p.x+.00001)+noise*.62+.13*s;
 float vein=pow(unit(1.-abs(sin(a*8.0+r*1.7))*.95),21.);
 float ram=pow(unit(1.-abs(sin(a*16.-r*9.1+noise))*.94),10.);
 float fall=1.-smoothstep(.21,.93,r+noise*.27);
 float filaments=(vein+.57*ram)*fall;
 float heat=f.x+f.w*.29;
 float mask=fall*(1.-smoothstep(.24,.77,r+noise*.27));
 ALBEDO=vec3(.009,.016,.023)+col*vec3(.16,.86,1.61)*heat*(19.*filaments+.57*mask);
 ALPHA=unit(1.33*mask+filaments*3.1)*smoothstep(-.33,.01,f.y)*(1.-smoothstep(.58,2.22,f.y));
}
