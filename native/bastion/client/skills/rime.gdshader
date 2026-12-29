// Six-branched frost fans and fine embedded fractures grow out from the cold front on the landscape.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 coord;
varying vec4 f;
varying vec3 dye;
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.033-MODEL_MATRIX[3].y;
 coord=vec4(VERTEX.xz,at);
}
float needles(vec2 p,float bend){
 vec2 id=floor(p);
 vec2 q=fract(p)-.5;
 float s=random2(id);
 float a=atan(q.y,q.x+.00001)+s*6.28+bend*.18;
 float w=abs(mod(a+PI/6.,PI/3.)-PI/6.);
 vec2 uv=length(q)*vec2(cos(w),sin(w));
 float b=uv.x-uv.y*.577;
 float branch=abs(fract(b*21.2)-.5)/21.;
 float dist=min(uv.y,branch+max(0.,uv.y-.047)*.167);
 float rim=smoothstep(.19,.54,length(q)+s*.11);
 return exp(-152.*dist)*(1.-rim)*(.23+1.37*s*s);
}
void fragment(){
 float r=length(coord.xy);
 if(r>1.)discard;
 vec2 p=coord.zw;
 float a=surf(p*1.73+f.z);
 float b=cloud(p*8.6);
 float c=cloud(p*36.2+a);
 float d=r+.154*(a-.47)+.051*(b-.5);
 float front=min(1.,f.x);
 float fresh=1.-smoothstep(front-.08,front+.032,d);
 float shine=exp(-abs(d-front)*18.)*(1.-smoothstep(.94,1.83,f.x));
 vec2 flow=p+.037*a+.014*b;
 float fans=needles(flow*.551,a)+.56*needles(flow*1.63,b);
 float crack=abs(a+.07*b+.019*c-.529);
 float vein=pow(unit(1.-crack*20.),3.);
 float rime=pow(unit(a+.31*b-.11),2.);
 vec3 dark=vec3(.009,.043,.138);
 vec3 colour=mix(dark,vec3(.09,.432,.637),rime);
 colour+=vec3(.53,.864,1.12)*(.32*vein+.56*fans+.94*shine+.163*c);
 ALBEDO=colour*dye;
 ALPHA=unit((fresh*(.39+.54*rime+.12*vein+.31*fans)+.53*shine)*f.w)*(1.-smoothstep(.74,1.,r));
}
