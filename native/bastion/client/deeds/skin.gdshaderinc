// Ground melted by a star: white gold, then gold, with a skin of night blue where it cools. Or what bursts out of torn
// ground: white, then blue, with a skin of night.
uniform bool blue;
vec3 molten(float heat,float flow,float fine){
 if(blue){
  float k=heat*.7+flow*.34+fine*.14-.13;
  return mix(mix(vec3(.012,.02,.09),vec3(.06,.3,1.25),smoothstep(.2,.48,k)),vec3(1.1,1.6,2.4),smoothstep(.52,.95,k));
 }
 float k=heat*.75+flow*.3+fine*.14-.04;
 return mix(mix(vec3(.012,.025,.075),vec3(1.05,.38,.06),smoothstep(.24,.5,k)),vec3(2.3,1.75,.95),smoothstep(.5,.92,k));
}
