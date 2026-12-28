// Pale steel at white heat, its own work still to be read, and flames that run over it towards the point.
vec3 steel_light(vec3 own,vec3 p,float graze,float t,out vec3 plain){
 float work=smoothstep(.02,.5,max(own.r,max(own.g,own.b)));
 vec3 q=vec3(p.x*1.5,p.y*.5-t*1.9,p.z*1.5);
 float run=surge(q)*.65+swell(q*vec3(2.6,1.9,2.6))*.24;
 plain=mix(vec3(.16,.13,.12),vec3(.78,.7,.62),work);
 return vec3(.26,.19,.135)*(work+.15)+pale_fire(smoothstep(.04,.6,run))*smoothstep(.04,.16,run)*.62
  +vec3(.8,.36,.1)*graze*graze*.6;
}
