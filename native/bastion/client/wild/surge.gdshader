// Melt with a body: a torn wall thrown up out of the ground round one point.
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
// Height of the skin: thick ropes that run up the wall, cut across by cracks.
float skin(vec3 p){
 float rope=eddy(p*vec3(2.1,.5,2.1))*.55+eddy(p*vec3(5.2,1.5,5.2))*.32+eddy(p*vec3(12.,4.2,12.))*.13;
 return rope;
}
void fragment(){
 float lap=foot.y*high;
 vec3 p=vec3(foot.x,lap*.6-dye.b*1.1,foot.z)+dye.g;
 float rope=skin(p);
 float fine=eddy(p*vec3(9.2,3.6,9.2))*.6+eddy(p*vec3(19.,8.,19.))*.4;
 // Near the lip only single strings and drops are left of the sheet, and as it falls all of it breaks up.
 float left=rope*1.25+fine*.3+.42-pow(foot.y,1.4)*1.02-drop*.8;
 if(left<0.||high<.05)discard;
 // The ropes are round: their skin turns from the eye towards the sides, and what looks up is lit by the sky.
 float step_=.05;
 vec2 slope=vec2(skin(p+vec3(step_,0.,step_))-skin(p-vec3(step_,0.,step_)),skin(p+vec3(0.,step_,0.))-rope)/step_;
 float round_=1./sqrt(1.+dot(slope,slope)*.35);
 float edge=smoothstep(0.,.3,left);
 float age=clamp(max(fx.x,0.)/(fx.y+fx.z+fx.w),0.,1.);
 // A black crust forms on the ropes, thickest where it is thin and old. Melt shows between them and in fine cracks.
 float cold=smoothstep(-.18,.3,rope+foot.y*.42+age*.75-.28+fine*.16);
 float crack=1.-smoothstep(0.,.085,abs(eddy(p*vec3(3.1,2.3,3.1)+7.)+fine*.2));
 float inside=(1.05-.45*foot.y-.4*age+.5*(.5-rope))*mix(.35,1.,edge);
 float k=mix(inside,.75*crack*(1.-.5*age),cold);
 vec3 rock=vec3(.034,.026,.023)*(.35+1.1*round_)*(.7+.5*fine);
 ALBEDO=rock*cold+molten(clamp(k,0.,1.3))*mix(.72,1.,round_)*mix(1.,smoothstep(.03,.2,k),cold);
}
