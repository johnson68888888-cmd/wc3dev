// What all let-loose water is made of: clear where it is whole, so that it bends what stands behind it, and white where it
// is torn. Wants swell.gdshaderinc before it and a lit shader round it.
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_linear_mipmap;
const vec3 FOAM=vec3(.56,.62,.62);
// How much light the water lets through and the colour it keeps for itself.
uniform vec3 pass_=vec3(.46,.68,.72);
uniform vec3 keep=vec3(.01,.036,.044);
// `n` in the eye's space, `near` metres to the eye, `thick` 0..1.
vec3 through(vec2 uv,vec3 n,vec3 eye,float near,float thick,float foam){
 float rim=1.-clamp(dot(n,eye),0.,1.);
 vec2 bend=vec2(-n.x,n.y)*(.25+.9*rim)*thick*.55/max(near,2.);
 vec3 back=textureLod(seen,clamp(uv+bend,vec2(.002),vec2(.998)),foam*2.).rgb;
 // Little of the sky lies on its flat, much of it on its rim.
 float sky=pow(rim,3.)*.5+.02;
 return ((mix(vec3(dot(back,vec3(.3,.5,.2))),back,1.-thick*.55)*mix(vec3(1.),pass_,thick)+keep*thick*dim(.3))*(1.-sky)+vec3(.3,.37,.4)*sky*dim(.2))*(1.-foam);
}
