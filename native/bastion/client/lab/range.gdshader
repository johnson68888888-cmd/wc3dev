// Cool reflected light on a set of plates split by runoff. The silhouette is actual terrain.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D mineral:source_color,filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 point;
void vertex(){
 point=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 if(n.y<.0)n=-n;
 vec2 flow=(point.xz+vec2(.38,-.173)*point.y)*.63;
 vec3 v=vec3(flow.x,point.y*.054,flow.y);
 float beds=field(v*.47);
 float drift=field(v*1.16+1.09*beds);
 float scree=field(v*2.93+drift);
 vec3 rock=texture(mineral,point.xz*.26+point.y*.13).rgb;
 float stone=length(rock);
 float ravine=smoothstep(.12,.68,drift+.51*(beds-.45)+.33*(scree-.49));
 float face=smoothstep(-.61,.81,dot(n,normalize(vec3(-.61,.31,.82))));
 float height=smoothstep(.0,9.41,point.y);
 float exposed=.16+(.41*face+.27*beds+.34*stone)*(.31+.89*ravine);
 float shade=exposed*(.41+.63*height)*(.73+.48*scree);
 vec3 shale=mix(vec3(.006,.006,.016),vec3(.035,.049,.083),shade);
 vec3 haze=vec3(.019,.021,.032)*smoothstep(31.,59.,length(point.xz));
 ALBEDO=shale+haze;
}
