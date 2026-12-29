// Twisted shoots share one tubular cross section. Negative strength binds a single enemy instead of the canopy.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 color;
varying vec3 seed;
#include "res://skills/growth.gdshaderinc"
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float n=random2(vec2(31.+id,f.z));
 float k=abs(f.w);
 float u=UV.x*smoothstep(-.087+n*.273,.34+.71*n,f.x+.128)*k;
 float width=(f.w<0.?.10:.034)*(.24+.82*n)*(.18+.69*(1.-u))*k;
 vec3 p=branch(id,u,f);
 vec3 d=normalize(branch(id,u+.0031,f)-p+vec3(.0,.00001,.0));
 vec3 a=normalize(cross(d,vec3(.43,.74,.344))+.00001);
 vec3 b=cross(d,a);
 float th=UV.y*TAU+u*17.;
 vec3 outward=cos(th)*a+sin(th)*b;
 p+=outward*width;
 vec2 world=(MODEL_MATRIX*vec4(p,1.)).xz;
 p.y+=(terrain_at(world)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=p;
 NORMAL=outward;
 color=vec4(COLOR.rgb,k);
 seed=vec3(n,f.x,float(f.w<0.));
}
void fragment(){
 vec2 p=vec2(UV.x*7.46+seed.x,UV.y*3.7+seed.x*47.);
 float n=surf(p);
 float green=pow(unit(1.-abs(n-.614)*9.),3.);
 float spring=.64+.34*sin(21.*UV.x-seed.y*8.6);
 ALBEDO=mix(vec3(.027,.009,.006),vec3(.164,.053,.034),n)*(.37+.86*cloud(p*7.9));
 float knot=pow(unit(.57+.43*cos(37.*UV.x-.9*seed.y+UV.y*TAU)),3.);
 vec3 sap=vec3(.09,1.71,.46)*(.012+green*spring*.57+.049*knot);
 vec3 amber=vec3(1.82,.89,.067)*(.006+.184*knot+.081*spring);
 EMISSION=color.rgb*color.w*(sap+amber*seed.z);
 ROUGHNESS=.52;
}
