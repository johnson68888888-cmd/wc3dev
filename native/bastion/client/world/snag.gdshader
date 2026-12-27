// Bare dead trees: bark laid from three sides, as the web version does.
shader_type spatial;
#include "res://world/ground.gdshaderinc"
uniform sampler2D bark : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grooves : filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 q;
varying vec3 facing;
varying vec2 base;
varying float vis;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 vis=shade(base);
 VERTEX*=step(.02,vis);
 q=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz*.8;
 facing=normalize(mat3(MODEL_MATRIX)*NORMAL);
}
void fragment(){
 vec3 n=normalize(facing);
 vec3 b=n*n;
 b*=b;
 b/=b.x+b.y+b.z;
 vec4 a=texture(bark,q.zy)*b.x+texture(bark,q.xz)*b.y+texture(bark,q.xy)*b.z;
 vec3 x=texture(grooves,q.zy).xyz*2.-1.,z=texture(grooves,q.xy).xyz*2.-1.;
 n=normalize(n+1.3*(vec3(0.,x.y,x.x)*b.x+vec3(z.x,z.y,0.)*b.z));
 NORMAL=normalize((VIEW_MATRIX*vec4(n,0.)).xyz);
 vec3 c=a.rgb*a.rgb*mix(.55,1.,a.a);
 if(tundra)c=mix(c,vec3(.36,.43,.53),smoothstep(.35,.8,n.y)*.7);
 ALBEDO=c*vis;
 ROUGHNESS=.85;
 SPECULAR=.2*vis;
}
