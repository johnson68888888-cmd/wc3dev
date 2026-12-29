// Reproduce the CPU's seeded rotation and ground sample for many independently moving rigid pieces.
uniform sampler2D samples:filter_nearest,repeat_disable;
uniform sampler2D terrain:filter_linear,repeat_disable;
vec4 draw_sample(int index){
 return texelFetch(samples,ivec2(index%textureSize(samples,0).x,0),0);
}
mat3 spin(vec3 d,float a){
 float s=sin(a),c=cos(a);
 vec3 k=d*(1.-c);
 return mat3(k*d.x+vec3(c,s*d.z,-s*d.y),
             k*d.y+vec3(-s*d.z,c,s*d.x),
             k*d.z+vec3(s*d.y,-s*d.x,c));
}
const vec3 UP=vec3(0.,1.,0.);
float bottom(vec2 p,bool nearest){
 vec2 span=vec2(textureSize(terrain,0));
 vec2 uv=p/span+.5;
 if(nearest)uv=(floor(uv*span)+.5)/span;
 return textureLod(terrain,uv,0.).r;
}
