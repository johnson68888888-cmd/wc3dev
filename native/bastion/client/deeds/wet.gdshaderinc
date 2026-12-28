// Thick liquids that take the light: dark in the body, wet on the folds.
uniform vec3 deep;
uniform vec3 pale;
vec3 thick(float flow,float fine,float heat){
 return mix(deep,pale,smoothstep(.1,.9,(flow*.5+.45+fine*.14)*(heat*.35+.65)));
}
