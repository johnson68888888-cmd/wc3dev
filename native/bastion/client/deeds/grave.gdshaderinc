// The bone emperor's fire: white at the root, green in the body, soot where it goes out.
vec3 grave(float heat,float flow,float fine){
 float k=heat*.95+flow*.5+fine*.24-.42;
 vec3 skin=mix(vec3(.003,.014,.012),vec3(.008,.2,.105),smoothstep(.04,.3,k));
 return mix(mix(skin,vec3(.1,.95,.42),smoothstep(.26,.56,k)),vec3(1.7,2.3,1.5),smoothstep(.52,.86,k));
}
