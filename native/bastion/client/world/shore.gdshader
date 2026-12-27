// Two wind-driven scales disturb the surface. Both wet sand and foam use the same continuous shoreline.
shader_type spatial;
render_mode cull_disabled,specular_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://hero/grain.gdshaderinc"
uniform sampler2D bed : source_color,filter_linear_mipmap,repeat_enable;
uniform float seconds;
varying vec2 p;
void vertex(){p=VERTEX.xz;}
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
 float spec=grain(p*vec2(2.1,6.7)+flow*2.9+head*4.);
 float flecks=smoothstep(.78,.98,spec)*(1.-smoothstep(0.,.13,length(fwidth(p))));
 float edge=wet-line;
 float wash=smoothstep(.38,.75,back+spec*.26);
 float white=(1.-smoothstep(.005,.17,edge))*(.077+.26*wash);
 white+=.115*(1.-smoothstep(.005,.025,abs(edge-.14-.033*sin(t*2.+head*4.))))*wash;
 vec3 deep=mix(vec3(.015,.064,.092),vec3(.029,.115,.137),head*.92+back*.24);
 vec3 sea=mix(deep,vec3(.067,.25,.244)+sand*.13,shallow);
 sea+=.054*flecks+vec3(.012,.017,.022)*smoothstep(.62,.93,back+.1*head);
 sea=mix(sea,vec3(.47,.64,.65),white);
 if(tundra)sea=mix(sea,vec3(.24,.4,.49),.24);
 if(rainy)sea=sea*vec3(.83,.86,.93)+.012*spec;
 float faded=shade(p);
 ALBEDO=sea*faded;
 EMISSION=vec3(.006,.014,.018)*faded;
 ROUGHNESS=.79;
 NORMAL=normalize(NORMAL+vec3(offset.x,offset.y,0.)*.24);
}
