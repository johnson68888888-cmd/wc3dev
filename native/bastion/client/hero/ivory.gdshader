// Ivory petals curl away from a green throat as the thread reaches the recipient.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 petal;
uniform float spacing;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float seed=random2(vec2(fx.x,id));
 float fall=unit(fx.z*(1.24-.21*seed)-.08*seed);
 float turn=id*spacing+fx.x+.29*seed+fall;
 float tilt=.21+(1.04+.35*seed)*fx.y+fall*(2.+seed);
 float y=UV.x;
 float width=(UV.y-.5)*.74*sqrt(max(.0,sin(PI*y)))*(.45+.78*y);
 float cup=.64*width*width+.19*y*y-.26*y;
 float size=fx.w*(1.+.21*seed)*(.14+.86*fx.y);
 vec3 axis=vec3(sin(turn),0.,cos(turn));
 float outwards=.018+fall*.28+size*(sin(tilt)*y+cos(tilt)*cup);
 VERTEX=axis*outwards+vec3(axis.z,0.,-axis.x)*size*width;
 VERTEX.y=fall*(.39-.91*fall)+size*(cos(tilt)*y-sin(tilt)*cup);
 petal=vec3(width,y,seed);
}
void fragment(){
 float vein=cloud(vec2(petal.x/(.31+petal.y)*34.,2.*petal.y+petal.z*13.));
 float ridge=smoothstep(.52,.75,vein);
 float light=smoothstep(.08,.79,petal.y+.17*vein);
 vec3 heart=vec3(.29,.74,.26);
 vec3 ivory=mix(vec3(.61,.39,.18),vec3(.96,.79,.49),light);
 ALBEDO=mix(heart,ivory,smoothstep(.09,.41,petal.y))*(.84+.16*ridge);
}
