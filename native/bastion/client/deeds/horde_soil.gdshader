// Forest floor broken by blows: bare soil heaved over its roots, and blood that wells up where it was struck hardest.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform sampler2D field:filter_linear,repeat_enable;
uniform vec2 corner;
uniform float clock;
varying vec2 spot;
void vertex(){
 spot=VERTEX.xz+corner;
 vec3 p=vec3(spot.x,elevation(spot)+.03,spot.y);
 p+=normalize(CAMERA_POSITION_WORLD-p)*.04;
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz;
}
// Ridges that meander, fork and break off, and never close into cells.
float roots(vec2 p,float rough){
 vec2 warp=vec2(rough,-rough);
 float trunk=abs(swell(vec3(p*.42+warp*.35,5.)));
 float twig=abs(swell(vec3(p*1.25+warp*.6,9.)));
 float gaps=smoothstep(-.35,.25,swell(vec3(p*.5,21.)));
 return max(ebb(.2,0.,trunk)*gaps,ebb(.24,0.,twig)*.5*(gaps*.6+.4));
}
void fragment(){
 vec2 p=spot;
 vec2 off=abs(p-corner);
 float rough=surge(vec3(p*.7,3.));
 float grit=swell(vec3(p*4.1,7.));
 vec2 q=p+vec2(rough*.5,rough*-.45)+grit*.05;
 vec3 mark=textureLod(field,q/(128.*.32),0.).rgb*ebb(19.,15.,max(off.x,off.y));
 float force=mark.x,churn=mark.y;
 if(churn<.01)discard;
 // The same roots a little towards the sun give a lit and a shaded flank.
 float bare=smoothstep(.3,.75,churn+rough*.15);
 float ridge=roots(p,rough);
 float flank=(ridge-roots(p+vec2(.07,.06),rough))*bare;
 float lump=swell(vec3(p*2.2,13.));
 vec3 earth=vec3(.075,.053,.036)*(grit*.22+lump*.22+.9)*clamp(flank*1.7+1.,.25,1.9);
 float hollow=smoothstep(.12,.42,swell(vec3(p*.62,31.))+rough*.3);
 float low=max(ridge*1.15,hollow);
 float wet=max(smoothstep(.42,.8,force)*smoothstep(.3,.62,low),smoothstep(.86,.97,force));
 float stain=smoothstep(.6,1.,churn)*smoothstep(0.,.6,low)*.75;
 float fresh=smoothstep(.82,.98,force);
 float ripple=clock*.12;
 float sheen=smoothstep(.15,.42,swell(vec3(p*2.3,ripple))-swell(vec3(p*2.3+vec2(.2,.17),ripple)));
 vec3 blood=mix(vec3(.046,.0016,.0024),vec3(.24,.005,.01),fresh)*(lump*.3+.9)+vec3(.2,.13,.13)*sheen;
 float cover=max(smoothstep(.03,.45,churn+rough*.18+grit*.06)*.8,wet*.95);
 ALBEDO=mix(mix(earth,vec3(.036,.012,.01),stain),blood,wet)*cover*dim(.35);
 ALPHA=cover;
}
