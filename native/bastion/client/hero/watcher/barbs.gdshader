// Iron thorns that leap out of the ring of shields, hang for a blink and crumble. fx: age, seconds, seed, radius within.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying float along;
varying float hot;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=UV2.x+fx.z*.37;
 float a=random2(vec2(id,2.3));
 float b=random2(vec2(id,7.1));
 float c=random2(vec2(id,4.9));
 float radius=length(MODEL_MATRIX[0].xyz);
 float t=fx.x-.05*c;
 float out_by=1.-exp(-19.*max(t,0.));
 float gone=1.-smoothstep(fx.y*.55,fx.y,t);
 float turn=TAU*(UV2.x+1.5*a)/34.;
 vec3 dir=vec3(sin(turn),0.,cos(turn));
 vec3 side=vec3(dir.z,0.,-dir.x);
 float rise=.13+.5*b*b;
 vec3 axis=normalize(dir+vec3(0.,rise,0.));
 vec3 top=cross(side,axis);
 float room=radius-fx.w;
 float len=(.55+1.25*b*b)*min(1.,room*.5);
 float tip=fx.w+room*(.3+.7*c)*out_by;
 vec3 v=VERTEX;
 vec3 p=side*v.x*(.026+.03*a)+top*v.y*(.026+.03*a)+axis*(v.z-1.)*len*gone*step(0.,t);
 p*=mix(.0,1.,gone);
 vec3 at=MODEL_MATRIX[3].xyz+dir*tip;
 float ground=textureLod(terrain,at.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 at.y=ground+.12+rise*(tip-fx.w)*.55-.4*square(1.-gone);
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at+p,1.)).xyz;
 NORMAL=normalize(side*NORMAL.x+top*NORMAL.y+axis*NORMAL.z);
 along=v.z;
 hot=exp(-9.*max(t,0.));
}
void fragment(){
 float n=surf(UV*vec2(7.,3.)+along*3.);
 ALBEDO=mix(vec3(.018,.017,.02),vec3(.085,.08,.085),n);
 METALLIC=.25;
 ROUGHNESS=.34+.3*n;
 EMISSION=vec3(3.,.85,.1)*hot*pow(along,5.)*(.4+n);
}
