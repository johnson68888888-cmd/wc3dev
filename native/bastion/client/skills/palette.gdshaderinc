// Plasma, solar fire, ice and ozone share the same draw batches.
vec3 heat(float element){
 if(element<.5)return vec3(.66,.15,1.37);
 if(element<1.5)return vec3(1.64,.47,.059);
 if(element<2.5)return vec3(.18,.53,1.47);
 return vec3(.51,.31,1.73);
}
vec3 hot(float element){
 if(element<.5)return vec3(1.62,.51,1.84);
 if(element<1.5)return vec3(2.6,1.37,.33);
 if(element<2.5)return vec3(.58,1.16,2.06);
 return vec3(1.21,1.07,2.61);
}
