// Ground a leader has opened: lava under a crust, soil soaked by silk, the burnt mouth of the vortex. It lies on the
// hills. Raw row: x and z of its middle, and up to three numbers of its own.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform int kind;
varying vec2 at;
varying flat vec3 own;
const float NEAR=3.;
const float OUTER=7.5;
void vertex(){
 float wide=kind==0?2.18*OUTER:kind==1?9.:12.;
 at=VERTEX.xz;
 own=vec3(MODEL_MATRIX[2][0],MODEL_MATRIX[3][0],MODEL_MATRIX[0][1]);
 vec2 spot=vec2(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0])+at*wide;
 vec3 p=vec3(spot.x,elevation(spot)+.045,spot.y);
 p+=normalize(CAMERA_POSITION_WORLD-p)*.05;
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz;
}
// The front runs from the crater to the edge, and what it opened glows and cools. Own: seconds since the blow, warning, heat.
vec4 lava(){
 vec2 p=at*2.18*OUTER;
 float crag=surge(vec3(p*1.34,.68)),grain=swell(vec3(p*9.2,1.27));
 float rough=crag*.91+grain*.158;
 float r=length(p)+rough*.41;
 float edge=ebb(OUTER+.21,OUTER-.89,r);
 float u=own.x-max(r-NEAR,0.)*.78/(OUTER-NEAR);
 float burn=smoothstep(-.026,.024,u);
 float shock=smoothstep(-.125,.013,u)*exp(-6.8*abs(u));
 vec2 warp=p+crag*.52+rough*.27+sin(p.yx*1.8)*.13;
 vec2 roots=warp/max(length(warp),1.43)*2.61+warp*.165;
 float channel=abs(swell(vec3(roots,1.842))+rough*.38);
 float veins=abs(surge(vec3(p*.94,1.6))+grain*.027);
 float melt=ebb(.093,.004,channel)*ebb(.61,-.36,crag)+ebb(.038,.003,veins)*smoothstep(-.16,.48,crag)*.79;
 float glow=shock*(smoothstep(-.097,.41,rough)*.86+.14)*1.33+melt*(burn*1.13+own.y*.34);
 float heat=glow*own.z*edge*(ebb(OUTER+.46,1.,r)*.53+.69);
 float burnt=(burn*.72+own.y*.31)*edge*own.z;
 return vec4(vec3(1.79,.125,.004)*heat+vec3(1.47,.81,.123)*heat*heat,burnt*(rough*.21+.93));
}
// Own: seconds of the move, seconds since the threads tore.
vec4 stain(){
 vec2 v=at*2.;
 float r=max(length(v),.001);
 float n=surge(vec3(v*6.77,.72));
 float cut=abs(swell(vec3(v/r*4.71+n*.7,.16)));
 float strand=ebb(.095,.008,cut)*smoothstep(-.22,.22,n);
 float creep=ebb(.11,-.02,r-smoothstep(.31,1.76,own.x)+n*.152);
 float wet=smoothstep(.06,.51,n)*.75+.15;
 float flare=exp(-14.*abs(own.y-r*.34));
 vec3 c=vec3(.164,.001,.009)*wet*dim(.45)+vec3(.79,.015,.026)*(strand*.67+flare*wet*2.8);
 return vec4(c,.74)*ebb(.94,.41,r+n*.27)*creep*ebb(5.96,4.96,own.x);
}
vec4 scar(){
 vec2 p=at*2.27;
 float r=max(length(p),.001),t=own.x;
 float n=surge(vec3(p*5.5,1.62)),mist=swell(vec3(p*14.,t*.46));
 vec2 warp=p+n*.132;
 float d=max(length(warp),.068);
 float swirl=surge(vec3(warp/d*3.55,d*4.+t*2.4));
 float dune=smoothstep(.04,.56,swirl+mist*.22)*ebb(.98,.22,r);
 float crack=abs(swell(vec3(warp/d*2.64+warp*1.59,.15))+n*.41);
 float seams=ebb(.073,.003,crack)*smoothstep(-.23,.26,n);
 float bloom=exp(-17.*abs(own.y-r*.32));
 float light=seams*(smoothstep(-.021,.07,own.y)*2.63+.26)+dune*.89+bloom*2.07;
 float k=ebb(1.,.63,r+n*.31)*smoothstep(1.97,2.89,t)*ebb(1.85,.48,own.y);
 return vec4(vec3(.28,.052,1.02)*light+vec3(.17,.49,1.)*bloom*dune,.86)*k;
}
void fragment(){
 vec4 c=kind==0?lava():kind==1?stain():scar();
 if(c.a+max(c.r,c.b)<.002)discard;
 ALBEDO=max(c.rgb,vec3(0.));
 ALPHA=clamp(c.a,0.,1.);
}
