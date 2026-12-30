// All fragments are rigid. Let the cracks open before the spring throws the wheels past the rim.
#include "res://skills/pieces.gdshaderinc"
const float SLICES=12.;
const float EXTINGUISH=.4;
vec3 scatter(vec3 p,vec4 state,float joint,mat3 model){
 bool shell=state.y== -1.;
 float id=shell?joint:2.*SLICES+joint+float(state.y== -3.)*9.;
 float angle=id*TAU/SLICES;
 vec3 centre=shell?vec3(cos(angle),sin(angle),0.)*(id<SLICES?.31:.79):vec3(0.);
 vec3 seed=vec3(random2(vec2(state.z,id)),random2(vec2(id,3.71)),random2(vec2(id+1.7,state.z)));
 float age=state.x;
 float t=age*smoothstep(.015,.23,age);
 float burst=1.-exp(-4.1*t);
 vec3 axis=normalize(seed-.5+vec3(.01,.02,.0));
 vec3 down=inverse(model)*vec3(0.,-4.9*t*t,0.);
 vec3 outwards=centre*(.29+.61*seed.y);
 if(!shell)outwards.xy=(seed.xy-.5)*1.43;
 vec3 motion=down+burst*(outwards+vec3(0.,0.,.11+.73*seed.z));
 return spin(axis,t*(2.1+5.3*seed.x))*(p-centre)+centre+motion;
}
