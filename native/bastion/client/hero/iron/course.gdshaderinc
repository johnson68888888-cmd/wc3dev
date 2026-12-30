// Both the pit and slab solve for arrival from the offset hammer, then rotate about the same buried edge.
#include "res://world/terrain.gdshaderinc"
uniform float hinge;
uniform float clearance;
uniform float bite;
struct Course {
 vec2 bed;
 vec2 root;
 float yaw;
 float width;
 float pitch;
 float sink;
 float open;
};
Course course(vec2 uv,vec2 variation,vec4 beat,vec4 blow,mat4 model){
 float radius=length(model[0].xyz);
 float yaw=uv.x+beat.z;
 float size=variation.x*blow.w;
 float d=clamp(radius*uv.y,clearance+size*1.16,radius-size);
 vec2 axis=vec2(sin(yaw),cos(yaw));
 vec2 bed=model[3].xz+axis*d;
 vec2 v=axis*(d/radius)-blow.xy;
 float a=1.-dot(blow.xy,blow.xy),o=dot(v,blow.xy);
 float own=beat.y-beat.x*(o+sqrt(max(0.,o*o+a*dot(v,v))))/max(.001,a);
 float rise=1.-pow(1.-clamp(own/(.072+.046*variation.y),0.,1.),3.);
 float fall=smoothstep(.094,.91+.28*variation.y,own);
 float sink=smoothstep(.54+.16*variation.y,.98,beat.w-1.);
 float crown=mix(.445,1.,smoothstep(1.6,radius-.88,d-size));
 float limit=asin(min(1.,crown/((1.+hinge)*size)));
 float pitch=min(limit,.56+.63*variation.y)*rise*(1.-.81*fall)*(1.-sink);
 return Course(bed,bed+axis*(size*hinge),yaw,size,pitch,sink,rise*(1.-sink));
}
