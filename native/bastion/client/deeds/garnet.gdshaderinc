// Light in and on red crystal: deep where it is thick, bright along its edges, and the sky on its faces. Needs
// swell.gdshaderinc before it. `face` and `look` in the world, `look` from the eye; `p`: the place in the stone.
#include "res://threads.gdshaderinc"
#include "res://rim.gdshaderinc"
vec3 garnet(vec3 face,vec3 look,vec3 p,float heat){
 float graze=grazing(face,look);
 vec3 sky=mix(vec3(.05,.03,.03),vec3(.55,.5,.56),smoothstep(0.,.75,reflect(look,face).y));
 float inner=swell(p*2.3)*.5+.5;
 // Heat runs in thin veins under the faces; the body stays dark however hot it is.
 float vein=filament(swell(p*8.5+inner*1.7),4.6,3.);
 float hot=min(heat,3.2);
 return mix(vec3(.035,.0005,.002),vec3(.11,.002,.005),inner*inner)+vec3(.15,.003,.006)*graze*graze
  +sky*(graze*.35+.05)*(1.-.8*dusk)*.55+vec3(.03,.0003,.001)*min(hot,1.)*inner+vec3(.8,.03,.015)*vein*hot*.24*inner;
}
