// The colour of the camp's acid: bright where it is fresh, at its edges and where it faces the sky.
vec3 acid(float heat, float flow, float fine, vec3 face, vec3 at, vec3 eye) {
 float up = abs(face.y), edge = 1. - abs(dot(face, normalize(eye - at)));
 float b = smoothstep(.17, .97, heat * .55 + flow * .42 + fine * .24 + up * .19);
 vec3 body = vec3(.014, .03, .006) + vec3(.13, .25, .012) * b;
 return body + vec3(.4, .5, .07) * pow(b, 7.) + vec3(.1, .16, .02) * pow(edge, 3.);
}
