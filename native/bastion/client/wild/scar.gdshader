// Scars hug the relief. The phase travels with the same mask as the fixed-step hit.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 fx;
varying vec2 p;
varying vec2 uv;
void vertex(){
 fx=INSTANCE_CUSTOM;
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 uv=VERTEX.xz;
 VERTEX.y=textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r+.073-MODEL_MATRIX[3].y;
}
void fragment(){
 float slot=fx.x;
 bool thorns=slot>2.5;
 bool lane=slot<.5||slot>2.5&&slot<3.5||slot>4.5;
 float r=length(uv);
 float d=lane?max(abs(uv.x),abs(uv.y)):r;
 if(d>1.)discard;
 float travel=lane?.5+.5*uv.y:r;
 if(slot>4.5)travel=max(0.,(travel-fx.w)/(1.-fx.w));
 float linger=slot>4.5?2.14:fx.w;
 float t=fx.y-fx.z*travel;
 float n=turbulence(p*1.46);
 float f=grain(p*11.);
 float twist=(n-.5)*.36+(f-.5)*.054;
 float a=atan(uv.y,uv.x+.000001);
 float root=lane?uv.x*2.2+twist*4.+sin(uv.y*11.+n)*.2:sin(a*5.+twist*6.+r*.82)*1.4;
 float veins=pow(max(0.,1.-smoothstep(.01,.27,abs(root))),.62);
 float cross_cut=abs(sin((lane?uv.y:r)*34.+twist*9.+a)*.72+twist);
 veins+=smoothstep(.01,.34,n)*(1.-smoothstep(.01,.1,cross_cut))*.61;
 float edge=1.-smoothstep(.75,1.05,d+twist);
 float rim=1.-smoothstep(.01,.11,abs(d-.91+twist*.61));
 float active=1.-smoothstep(.19,linger,t);
 float expose=smoothstep(-1.54,-.14,fx.y);
 float heatup=smoothstep(-.46,.0,t);
 float at=smoothstep(-.04,.02,t);
 float wave=exp(-abs(t)*11.);
 float warn=(.33+.18*sin(fx.y*12.-travel*8.))*expose;
 float threads=clamp(.51*veins+rim*.38,0.,1.);
 float pulse=(heatup*.26+.09+wave*.45)*(1.-at)+at;
 float glow=threads*(pulse+warn)+wave*(.08+.3*n);
 vec3 c=thorns?mix(vec3(.053,.003,.009),vec3(.71,.015,.024),glow):heat(glow*.83);
 vec3 old=thorns?vec3(.061,.005,.007):vec3(.022,.013,.01);
 c+=wave*(.13+veins*.54)*(thorns?vec3(1.15,.11,.063):vec3(2.12,.83,.16));
 c=mix(old,c,mix(1.,active,at))*.87;
 ALBEDO=c;
 ALPHA=clamp(expose*(edge*(.12+(thorns?.3:.54)*at+.4*warn)+rim*(.7-.28*at)+veins*(.36+.4*at))*(1.-smoothstep(linger*.63,linger,t)),0.,.94);
}
