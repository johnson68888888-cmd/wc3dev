// Stamps stay attached to the terrain. The upright column carries the current bearer displacement in metres.
vec3 terrain_space(vec3 local,mat4 m){
 return m[3].xyz+local*m[0].x;
}
float open_ground(vec2 point,mat4 m){
 float distance_now=length(point-m[3].xz-m[1].xz);
 return smoothstep(.463,.691,distance_now/m[0].x);
}
