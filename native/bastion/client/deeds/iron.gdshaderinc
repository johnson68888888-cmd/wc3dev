// Colour of heated iron from black scale to white heat.
vec3 iron(float k){
 vec3 coal=mix(vec3(0.),vec3(.75,.06,.008),smoothstep(.02,.35,k));
 vec3 hot=mix(vec3(2.1,.5,.06),vec3(2.9,1.9,.95),smoothstep(.9,1.5,k));
 return mix(coal,hot,smoothstep(.3,.95,k));
}
