// Three articulated pairs. Overlapping coverts shade the bases of distinct, longer flight feathers.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
varying vec3 pigment;
varying vec3 grain;
varying vec4 gloss;
void vertex(){
 vec4 m=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float pair=mod(floor(id*.5),3.);
 float tier=floor(id/108.);
 float s=mod(floor(id/6.),18.)/17.;
 float side=sideOf(id);
 float seed=random2(vec2(floor(id*.5),27.1));
 float u=UV.x;
 float band=2.*UV.y-1.;
 float width=shape(u);
 float emergence=smoothstep(.02,.62,m.y-.137*abs(pair-1.)-.104*step(1.5,pair)-.055*seed);
 float opening=.82+.18*emergence;
 float angle=pair<.5?.802:(pair<1.5?.056:-.479);
 float lens=pair<.5?.846:(pair<1.5?1.:.749);
 vec3 arm=vec3(.022+.525*s,.035+.105*s+.118*sin(4.17*s),-.059*s-.037*sin(PI*s));
 float outer=pow(s,3.88);
 vec3 tip=vec3(.121+.975*pow(s,1.104),-.218-.052*sin(5.84*s)+.536*outer,-.075-.13*sin(PI*s));
 tip.y+=.04*seed+.029*sin(s*14.3);
 vec3 axis=tip-arm;
 float chord=pow(.615,tier);
 vec3 p=arm+axis*u*chord;
 vec2 tangent=normalize(vec2(-axis.y,axis.x));
 float flutter=sin(m.x*6.32-3.15*u+seed*6.2);
 float w=(.047+.031*s+.006*seed)*width*(1.-.094*tier);
 p.xy+=tangent*(band*w+.055*chord*sin(PI*u));
 p.xy+=tangent*smoothstep(.7,.98,u)*sin(34.*u+3.8*seed)*.0017;
 p.z+=.014*tier+(.019*abs(band)+.026*chord)*sin(PI*u)+.009*u*flutter;
 p.xy=turn2(p.xy,angle+(.29-.133*pair)*(1.-emergence)+.079*sin(m.x*2.38-1.27*pair-.98*s));
 p.z-=(2.-pair)*.051*smoothstep(.0,.42,s+u);
 p*=lens*opening;
 p=sail(p,m,.39+.23*pair,.48*pair+.01*side);
 float kept=emergence*(.83+.17*m.y);
 p.y=max(-.328,p.y);
 p.x=max(.019,p.x);
 VERTEX=clearance(p*vec3(side,1.,1.)*max(.0001,kept),MODEL_MATRIX);
 float sweep=exp(-abs(.91*length(p.xy)-1.38*(m.w+.497-.095*pair))*9.4);
 gloss=vec4(.13+.17*seed+sweep*2.17+impact(m.w),tier,s,kept);
 grain=vec3(seed,tier*.19,s);
 pigment=COLOR.rgb;
}
void fragment(){
 float u=UV.x;
 float edge=abs(UV.y*2.-1.);
 float glint=gloss.x;
 float hollow=.79+.21*smoothstep(.18,.74,u);
 vec3 vane=feather(UV,grain,glint);
 float seam=smoothstep(.59,.98,u)*smoothstep(.41,.97,edge);
 float crest=.63*smoothstep(2.1,3.,gloss.y)+.17*seam+.27*(1.-smoothstep(.18,.49,u));
 float spine=(1.-smoothstep(.0,.046,edge))*(1.-smoothstep(.43,.88,u));
 vec3 china=mix(vec3(.23,.24,.33),vec3(1.09,1.14,1.28),smoothstep(.0,.86,u));
 vec3 ink=vane*vec3(.87,1.01,1.26)*hollow+.22*china;
 ink=mix(ink,vec3(1.13,.49,.081)*(.29+glint+u),crest);
 ink*=.52+.47*smoothstep(.19,.87,u);
 ink*=1.-.29*smoothstep(.42,.94,edge)*(1.-.54*u);
 ink+=vec3(1.98,1.21,.38)*(seam+.29*spine)*(.47+glint);
 ALBEDO=pigment*ink*gloss.w;
}
