// The two liquids of the wild lords. Melt runs from black crust through dull red to a small yellow heart, blood stays dark.
vec3 molten(float k){
 vec3 c=mix(vec3(.05,.004,.001),vec3(.85,.07,.004),smoothstep(.05,.5,k));
 c=mix(c,vec3(1.9,.36,.018),smoothstep(.48,1.,k));
 return mix(c,vec3(3.3,1.45,.2),smoothstep(1.05,1.7,k));
}
vec3 gory(float k){
 vec3 c=mix(vec3(.008,.0,.001),vec3(.1,.002,.005),smoothstep(.04,.5,k));
 c=mix(c,vec3(.34,.008,.012),smoothstep(.5,1.,k));
 return mix(c,vec3(.95,.045,.04),smoothstep(1.05,1.7,k));
}
