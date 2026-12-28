// What dresses the domains of the neutral powers: stone, wood and coral that take snow and the fog of war, with light in
// their embers, lamps and crystals.
shader_type spatial;
#include "res://world/ground.gdshaderinc"
uniform sampler2D paint : source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : filter_linear_mipmap_anisotropic,hint_normal;
// The light, the colours it is richer in than the rest, and from how much of them.
uniform vec3 tone;
uniform vec3 rich;
uniform float from;
uniform float breath;
uniform float rate;
varying float vis;
varying vec2 base;
varying float above;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 vis=shade(base);
 VERTEX*=step(.02,vis);
 above=normalize(mat3(MODEL_MATRIX)*NORMAL).y;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 vec3 mr=texture(orm,UV).rgb;
 float snow=tundra?.55*smoothstep(.5,.9,above):0.;
 ALBEDO=mix(ink,vec3(.82,.86,.92),snow)*vis;
 ROUGHNESS=mix(mr.g,.9,snow);
 METALLIC=mr.b*.8;
 SPECULAR=.5*vis;
 vec3 n=normalize(NORMAL);
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX);
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 vec2 b=texture(bumps,UV).xy*2.-1.;
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(0.,1.-dot(b,b))));
 float share=smoothstep(from,from*4.+.05,dot(ink,rich));
 float pulse=1.+breath*sin(TIME*rate+base.x*.3+base.y*.2);
 EMISSION=tone*share*(dot(ink,vec3(.4,.3,.3))+.15)*pulse*vis;
}
