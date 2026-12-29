// Separate the blue stone from the rest of a painted surface.
float blue_stone(vec3 ink){
 return smoothstep(.14,.4,ink.b-ink.r*.92)*smoothstep(.25,.6,max(ink.b,ink.g));
}
