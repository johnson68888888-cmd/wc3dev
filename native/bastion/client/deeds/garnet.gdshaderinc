// Light in and on red crystal: deep where it is thick, bright along its edges, and the sky on its faces. Needs
// swell.gdshaderinc before it. `face` and `look` in the world, `look` from the eye; `p`: the place in the stone.
vec3 garnet(vec3 face,vec3 look,vec3 p,float heat){
 float graze=1.-min(abs(dot(face,look)),1.);
 vec3 sky=mix(vec3(.05,.03,.03),vec3(.55,.5,.56),smoothstep(0.,.75,reflect(look,face).y));
 float inner=swell(p*2.3)*.5+.5;
 return mix(vec3(.035,.0005,.002),vec3(.2,.004,.01),inner*inner)+vec3(.22,.004,.008)*graze*graze
  +sky*(graze*.35+.05)*(1.-.8*dusk)*.55+vec3(.3,.002,.006)*heat*(inner*.5+.18);
}
