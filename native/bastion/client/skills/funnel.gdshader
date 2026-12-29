// Three noisy skins, charcoal on the cool side and a scattering yellow core showing through the tears.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_premul_alpha,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
varying vec4 f;
varying vec3 dye;
varying vec3 place;
varying flat float layer;
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 layer=VERTEX.z;
 float h=UV.y;
 float angle=UV.x*TAU;
 float t=f.y;
 vec2 d=vec2(cos(angle),sin(angle));
 float n=vl(2.4*d+vec2(h*7.4-t*2.63,h*2.93+t*.77));
 float w=(.334+.394*layer+.247*(n-.42))*(.49+.51*f.w);
 vec3 p=pyre(h,angle,w,t,f.x);
 place=vec3(d,h);
 p.y=p.y*(.16+.84*f.w)-.044;
 VERTEX=p;
}
void fragment(){
 float t=f.y;
 float h=place.z;
 float th=h*5.39-t*(2.1-.31*layer)+layer*2.93;
 mat2 turn=mat2(vec2(cos(th),sin(th)),vec2(-sin(th),cos(th)));
 vec2 arc=turn*place.xy;
 float n=cloud(arc*1.96+vec2(h*3.1-t*2.1,t*.61));
 float shear=n*1.29+h*6.21-t*3.31;
 float grain=cloud(arc*6.21+vec2(shear,h*3.97-t*.9)+n);
 float detail=cloud(arc*19.+vec2(shear*4.9,grain*1.599-t*1.47));
 float folds=cloud(arc*3.67+vec2(detail*.43+grain*.51,n+shear*.81));
 float fuel=.39*n+.34*folds+.18*grain+.09*detail;
 float edge=1.-smoothstep(.71,1.,h+.33*(.6-n));
 float torn=smoothstep(.21+.124*layer,.57+.086*layer,fuel+.061-.127*h);
 float heat=.461+1.14*(fuel-.31)+.11*(detail-.5)-.134*layer-.235*h+.062*f.w;
 heat+=.116*sin(folds*7.+1.6*n);
 float density=torn*edge*f.w*(.96-.19*layer)*smoothstep(.006,.059,h);
 ALBEDO=coals(heat)*dye*density;
 ALPHA=density;
}
