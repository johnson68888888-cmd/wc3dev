// Melt with a body: a torn wall thrown up out of the ground round one point. Wide it is a wave, thin and tall it is a jet.
// It goes up fast, hangs, and is pulled down harder and harder. fx: age, seconds it rises, hangs and falls.
// dye: metres its lip is thrown out, seed, clock.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_opaque,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/ramp.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec3 foot;
varying flat vec4 fx;
varying flat vec4 dye;
varying float drop;
varying float high;
float grain(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.zyx+31.32);
 return fract((p.x+p.y)*p.z);
}
// -1..1
float eddy(vec3 p){
 vec3 n=floor(p),f=p-n;
 f=f*f*(3.-2.*f);
 float a=mix(mix(grain(n),grain(n+vec3(1.,0.,0.)),f.x),mix(grain(n+vec3(0.,1.,0.)),grain(n+vec3(1.,1.,0.)),f.x),f.y);
 float b=mix(mix(grain(n+vec3(0.,0.,1.)),grain(n+vec3(1.,0.,1.)),f.x),mix(grain(n+vec3(0.,1.,1.)),grain(n+vec3(1.,1.,1.)),f.x),f.y);
 return mix(a,b,f.z)*2.-1.;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 vec2 wide=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[2].xyz));
 float v=UV.y;
 vec2 round_=vec2(sin(UV.x*TAU),cos(UV.x*TAU));
 vec2 at=round_*wide;
 drop=max(fx.x-fx.y-fx.z,0.)/fx.w;
 float up=clamp(fx.x/fx.y,0.,1.);
 float lift=(1.-pow(1.-up,3.))*max(1.-drop*drop,0.);
 float finger=eddy(vec3(at*1.5+round_*2.6,dye.g+fx.x*.5));
 float tall=clamp(.66+.75*eddy(vec3(at*.33+round_*.8,dye.g))+.5*finger,.1,1.5);
 high=length(MODEL_MATRIX[1].xyz)*tall*lift;
 float thrown=min(max(fx.x,0.)/(fx.y+fx.z+fx.w),1.);
 float sway=eddy(vec3(at*.9,v*2.2-dye.b*1.7+dye.g))*.3;
 float far=pow(v,1.7)*dye.r*(thrown*.8+.35)*tall+pow(1.-v,3.)*high*.16;
 at+=round_*(far+sway*v*min(high,1.4));
 foot=vec3(round_*wide,v).xzy;
 vec2 spot=MODEL_MATRIX[3].xz+at;
 // Every stretch of it stands on its own ground.
 float y=textureLod(terrain,spot/float(textureSize(terrain,0).x)+.5,0.).r+v*(high+.25)+sway*high*.12-.25;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(spot.x,y,spot.y,1.);
}
void fragment(){
 vec3 p=vec3(foot.x,foot.y*high*.55-dye.b*1.2,foot.z)+dye.g;
 float flow=eddy(p*vec3(1.9,.6,1.9))*.6+eddy(p*vec3(4.1,1.3,4.1))*.4;
 float fine=eddy(p*vec3(8.2,1.9,8.2))*.6+eddy(p*vec3(17.,3.4,17.))*.4;
 // The sheet thins towards its lip and tears into strings, and all over as it falls.
 float thin=foot.y*foot.y*.78+drop*.8-.36;
 float left=flow*.6+fine*.42+.3-thin;
 if(left<0.||high<.05)discard;
 float heat=1.-foot.y*.42-max(fx.x,0.)*.26-drop*.25;
 // Dark skin forms in ropes on what is still bright inside. A torn edge has gone cold already.
 float rope=smoothstep(-.1,.5,fine+flow*.5);
 float k=.42+heat*.42+flow*.36-rope*.34;
 ALBEDO=molten(clamp(k,.12,1.22)*mix(.5,1.,smoothstep(0.,.2,left)));
}
