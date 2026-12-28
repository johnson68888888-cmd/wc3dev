// The fire of the eclipsed god: his crescents and leaps from dark ember to white gold, his sword nearly white.
vec3 gold(float k){
 return mix(mix(vec3(.16,.018,.002),vec3(1.15,.3,.03),smoothstep(0.,.45,k)),vec3(2.1,1.15,.32),smoothstep(.45,1.,k));
}
vec3 pale_fire(float k){
 return mix(mix(vec3(.5,.1,.012),vec3(1.2,.46,.11),smoothstep(0.,.45,k)),vec3(1.55,1.22,.78),smoothstep(.45,1.,k));
}
vec3 soul_fire(float k){
 return mix(mix(vec3(.2,.03,.55),vec3(.95,.36,1.75),smoothstep(0.,.45,k)),vec3(2.,1.6,2.3),smoothstep(.45,1.,k));
}
// Torn sheets of the corona: white gold at the root, amber in the body, a deep glow where they go out.
vec3 corona(float heat,float broad,float fine){
 float k=heat*.95+broad*.55+fine*.26-.42;
 vec3 skin=mix(vec3(.2,.03,.004),vec3(.62,.15,.015),smoothstep(.06,.3,k));
 return mix(mix(skin,vec3(1.45,.6,.13),smoothstep(.26,.56,k)),vec3(2.7,2.05,1.15),smoothstep(.46,.8,k));
}
