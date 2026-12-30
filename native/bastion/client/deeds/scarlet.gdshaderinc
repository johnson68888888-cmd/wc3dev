// Keep the luminance already shaded by the world, including dark seams in paving and grass.
vec3 drained(vec3 c){
 float grey=dot(c,vec3(.2126,.7152,.0722));
 float blood=smoothstep(.53,.78,(c.r-max(c.g,c.b))/max(c.r,.0001));
 return mix(vec3(grey),c,blood);
}
