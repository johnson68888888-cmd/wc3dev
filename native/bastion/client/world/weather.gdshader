// Camera-local precipitation in three dimensions. The drop phase is a function of simulation time.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://world/ground.gdshaderinc"
uniform vec2 centre;
uniform float seconds;
uniform float reach;
varying float intensity;
#include "res://sparks.gdshaderinc"
float dice(float x){return phase_noise(x,12.94,16042.95);}
void vertex(){
 float key=float(INSTANCE_ID)+.3;
 vec2 k=vec2(dice(key),dice(key+87.2));
 float g=dice(key+23.4);
 float fall=rainy?1.14:.151+.084*g;
 float phase=fract(seconds*fall+dice(key+4.2));
 vec2 q=k*reach+vec2(2.6,1.2)*seconds*(rainy?1.6:.39);
 if(!rainy)q+=vec2(.6*sin(phase*8.+key),.32*cos(phase*7.+key));
 vec2 x=centre+mod(q-centre,reach)-.5*reach;
 float y=elevation(x)+(1.-phase)*15.;
 vec4 at=VIEW_MATRIX*vec4(x.x,y,x.y,1.);
 float scale=clamp(reach/56.,.76,2.1);
 vec2 shape=rainy?vec2(.025,.5):vec2(.072);
 at.xy+=shape*scale*VERTEX.xy*(.66+.7*g);
 if(rainy)at.x-=VERTEX.y*.14*scale;
 VERTEX=at.xyz;
 intensity=(rainy?.31:.65)*smoothstep(.0,.09,phase)*smoothstep(0.,.1,1.-phase);
 intensity*=step(.16,textureLod(vision,map_uv(x),0.).r);
 MODELVIEW_MATRIX=mat4(1.);
}
void fragment(){
 float f=1.-smoothstep(.13,.5,length(UV-.5));
 ALBEDO=rainy?vec3(.51,.68,.79):vec3(.91,.96,1.);
 ALPHA=f*intensity;
}
