// Reconstruct a view-space point before the perspective divide.
vec4 view_depth(mat4 projection_inv,vec2 uv,float depth){
 return projection_inv*vec4(uv*2.-1.,depth,1.);
}
float soft_depth(float z,vec4 behind_point,float fade){
 return smoothstep(0.,fade,z-behind_point.z/behind_point.w);
}
