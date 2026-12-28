// Briars of black iron that whip out from under the shields, each its own crooked way, and draw back into the ground.
// VERTEX: section and thorn in metres. UV: place along the stem, how much of a thorn. UV2: number of the stem.
// fx: age, seconds, seed, radius within.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying float along;
varying float thorn;
varying float hot;
vec3 stem(float s,vec4 v,float radius,float inner,vec3 heart){
 float turn=TAU*v.x;
 vec3 dir=vec3(sin(turn),0.,cos(turn));
 vec3 side=vec3(dir.z,0.,-dir.x);
 float room=(radius-inner)*(.42+.56*v.y);
 float sway=(v.z-.5)*2.;
 vec3 p=heart+dir*(inner*(.62+.3*v.w)+room*s)+side*(sway*1.1*s*s+.24*sin(s*8.+v.w*9.)*s);
 float ground=textureLod(terrain,p.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 p.y=ground-.06+(.35+.75*v.w)*sin(PI*pow(s,.75))*(1.-.35*s)+.1*sin(s*15.+v.z*20.)*s*(1.-s);
 return p;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=UV2.x+fx.z*.37;
 // Bunched, never evenly round.
 float slot=floor(UV2.x*.5)/4.5+.13*(UV2.x-2.*floor(UV2.x*.5));
 vec4 v=vec4(slot+.12*random2(vec2(id,2.3))+fx.z*.171,random2(vec2(id,7.1)),random2(vec2(id,4.9)),random2(vec2(id,1.3)));
 float t=fx.x-.07*v.w;
 float grown=1.-exp(-17.*max(t,0.));
 float gone=smoothstep(fx.y*.5,fx.y,t);
 float s=UV.x*grown*(1.-gone);
 float radius=length(MODEL_MATRIX[0].xyz);
 vec3 heart=MODEL_MATRIX[3].xyz;
 vec3 p=stem(s,v,radius,fx.w,heart);
 vec3 way=normalize(stem(s+.02,v,radius,fx.w,heart)-stem(max(0.,s-.02),v,radius,fx.w,heart)+vec3(0.,1e-4,0.));
 vec3 side=normalize(cross(way,vec3(0.,1.,0.)));
 vec3 top=cross(side,way);
 float thick=(1.-.8*UV.x)*(1.-gone)*step(0.,t)*(.8+.5*v.y);
 vec3 at=p+(side*VERTEX.x+top*VERTEX.y+way*VERTEX.z)*thick;
 at.y-=.25*gone;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at,1.)).xyz;
 NORMAL=normalize(side*NORMAL.x+top*NORMAL.y+way*NORMAL.z);
 along=UV.x;
 thorn=UV.y;
 hot=exp(-8.*max(t,0.));
}
void fragment(){
 float n=surf(vec2(along*60.,thorn*3.+UV2.x*4.));
 ALBEDO=mix(vec3(.02,.016,.015),vec3(.1,.085,.078),n*n+.35*thorn);
 METALLIC=.35;
 ROUGHNESS=.32+.35*n;
 EMISSION=vec3(1.6,.5,.09)*hot*smoothstep(.3,1.,thorn*.6+along*.6)*(.4+n);
}
