// Two wind-driven scales disturb the surface. Both wet sand and foam use the same continuous shoreline.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://hero/grain.gdshaderinc"
uniform sampler2D bed : source_color,filter_linear_mipmap,repeat_enable;
uniform float seconds;
uniform vec3 haze : source_color;
varying vec2 p;
void vertex(){p=VERTEX.xz;}
// Two crossing trains of short ripples. Broad slopes would mirror the sun in sheets.
float ripples(vec2 q,float t){
 return grain(q*vec2(1.9,2.6)+vec2(.8,-.35)*t)*.6+grain(q*vec2(4.6,3.4)-vec2(.5,.9)*t)*.4;
}
void fragment(){
 float t=seconds;
 vec2 uv=map_uv(p);
 vec2 flow=vec2(.57,-.23)*t;
 float head=turbulence(p*.47-flow*.21);
 float back=grain(p*vec2(.94,1.7)+flow*.72+1.3*head);
 float wet=texture(slopes,uv).r+.095*(head-.5)+.044*(back-.5);
 float line=.5+.016*sin(t*2.7+head*7.);
 if(wet<line)discard;
 float y=max(.0,-elevation(p));
 float depth=max(y,.48*smoothstep(.54,.97,wet));
 float shallow=1.-smoothstep(.03,1.43,depth);
 vec2 offset=vec2(head-.5,back-.5);
 vec3 sand=texture(bed,p*.16+offset*.077).rgb;
 float far=1.-smoothstep(38.,130.,length(VERTEX));
 float spec=grain(p*vec2(2.1,6.7)+flow*2.9+head*4.);
 float flecks=smoothstep(.78,.98,spec)*(1.-smoothstep(0.,.13,length(fwidth(p))));
 float edge=wet-line;
 float wash=smoothstep(.38,.75,back+spec*.26);
 float white=(1.-smoothstep(.005,.17,edge))*(.077+.26*wash);
 white+=.115*(1.-smoothstep(.005,.025,abs(edge-.14-.033*sin(t*2.+head*4.))))*wash;
 float swell=turbulence(p*.055-flow*.03);
 vec3 deep=mix(vec3(.005,.017,.024),vec3(.01,.033,.038),swell);
 vec3 sea=mix(deep,vec3(.018,.058,.053)+sand*.13,shallow*shallow);
 sea+=(.03*flecks+vec3(.004,.007,.009)*smoothstep(.62,.93,back+.1*head))*far;
 sea=mix(sea,vec3(.29,.36,.35),white*.72);
 if(tundra)sea=mix(sea,vec3(.13,.21,.27),.3);
 if(rainy)sea=sea*vec3(.83,.86,.93)+.012*spec;
 float faded=shade(p);
 ALBEDO=sea*faded;
 float land=max(abs(p.x),abs(p.y))-span*.5;
 float remote=smoothstep(0.,110.,land);
 ALBEDO*=1.-remote;
 EMISSION=haze*remote;
 ROUGHNESS=mix(.55,.4,far);
 SPECULAR=mix(.08,.17,far)*faded*(1.-remote);
 float level=ripples(p,t);
 vec2 tilt=vec2(ripples(p+vec2(.14,0.),t),ripples(p+vec2(0.,.14),t))-level;
 vec3 chop=vec3(-tilt.x*(.35+.5*swell)*far-offset.x*.05,1.,-tilt.y*(.35+.5*swell)*far-offset.y*.05);
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(chop),0.)).xyz);
}
