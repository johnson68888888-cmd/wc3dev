// An uneven skin of slime ripples on the flying droplet, brightest opposite the source.
shader_type spatial;
render_mode cull_disabled,unshaded;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 source;
varying vec3 hue;
varying vec4 f;
void vertex(){
 f=INSTANCE_CUSTOM;
 hue=COLOR.rgb;
 source=VERTEX;
 VERTEX*=1.+.117*sin(13.*source.y+17.*f.x);
}
void fragment(){
 float n=field(source*4.7+vec3(.0,2.31*f.x,.0));
 vec3 body=texture(paint,UV).rgb;
 float rim=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.);
 float k=smoothstep(.35,.73,n+.21*body.r);
 vec3 green=mix(vec3(.016,.061,.012),vec3(.41,1.16,.043),k);
 float vein=exp(-abs(n-.638)*71.);
 ALBEDO=hue*(green+vec3(.69,1.32,.141)*(rim+.48*vein)+.13*body);
}
