// The sword of the waltz: it sets from the pommel to the point. Guard and grip stay silver, what cuts is blood.
// Instance: how much of it has set 0..1, how hot it is.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/garnet.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
// The lowest and the highest of its own heights.
uniform vec2 ends;
varying vec3 own;
varying flat vec2 run;
void vertex(){
 own=VERTEX;
 run=INSTANCE_CUSTOM.xy;
}
void fragment(){
 float h=(own.y-ends.x)/(ends.y-ends.x);
 float left=run.x*1.12-.05-h+swell(own*9.)*.035;
 if(left<=0.)discard;
 vec3 ink=texture(paint,UV).rgb;
 float lum=dot(ink,vec3(.3,.5,.2));
 float blade=smoothstep(.42,.47,h);
 float wet=ebb(.09,0.,left)*ebb(1.02,.98,run.x);
 vec3 face=normalize((INV_VIEW_MATRIX*vec4(NORMAL,0.)).xyz);
 ALBEDO=mix(mix(ink*.6,vec3(.34,.006,.014)*(lum*1.1+.25),blade),vec3(.4,.004,.01),wet);
 ROUGHNESS=.32;
 METALLIC=.25;
 EMISSION=garnet(face,-(INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz,own*7.,run.y)*blade*(lum*.9+.3)+vec3(.9,.012,.025)*wet;
}
