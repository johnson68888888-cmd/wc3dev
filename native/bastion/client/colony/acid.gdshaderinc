// The colour of the camp's acid: bright where it is fresh, at its edges and where it faces the sky.
vec3 acid(float heat, float flow, float fine, vec3 face, vec3 at, vec3 eye) {
 float up = abs(face.y), edge = 1. - abs(dot(face, normalize(eye - at)));
 float b = smoothstep(.17, .97, heat * .55 + flow * .42 + fine * .24 + up * .19);
 return vec3(.012, .054, .009) + vec3(.17, .49, .011) * b + vec3(.74, .9, .074) * pow(b, 7.) + vec3(.41, .67,
  .075) * pow(edge, 3.);
}
