// A broken spike: its splinters leave from where they stood, fall, skip once and melt.
// The diagonal of the basis carries reach, throw and size. Custom: age, height it stood, seed, life.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ice.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying flat vec2 fx;
varying vec3 world;
mat3 spin(vec3 a,float w){
 float s=sin(w),c=cos(w),o=1.-c;
 return mat3(vec3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s),
  vec3(o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s),vec3(o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c));
}
void vertex(){
 float id=UV2.x+INSTANCE_CUSTOM.z*2.31;
 float a=random2(vec2(id,3.7)),b=random2(vec2(id,9.1)),c=random2(vec2(id,.6)),d=random2(vec2(id,6.4));
 float reach=MODEL_MATRIX[0].x,lift=MODEL_MATRIX[1].y,size=MODEL_MATRIX[2].z;
 float t=INSTANCE_CUSTOM.x,life=INSTANCE_CUSTOM.w;
 const float G=11.;
 float y0=INSTANCE_CUSTOM.y*(.06+.88*b*b);
 vec2 dir=vec2(cos(a*TAU),sin(a*TAU));
 float vy=lift*(.25+.9*c);
 float land=(vy+sqrt(vy*vy+2.*G*y0))/G;
 float air=min(t,land),after=max(0.,t-land);
 float run=reach*(.25+.75*d);
 vec2 off=dir*(.1*(1.-b)+run*(air+.45*(1.-exp(-after*5.))/5.*2.));
 float y=y0+vy*air-.5*G*air*air;
 float hop=(G*land-vy)*.24;
 if(after>0.)y=max(0.,hop*after-.5*G*after*after);
 vec3 root=MODEL_MATRIX[3].xyz+vec3(off.x,0.,off.y);
 float ground=textureLod(terrain,root.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 root.y=ground+y+.03;
 mat3 turn=spin(normalize(vec3(b-.5,c-.4,d-.5)+.01),TAU*a+(7.+9.*b)*(air+.2*(1.-exp(-after*6.))));
 float s=size*(.35+1.1*c*c)*(1.-smoothstep(life*(.5+.3*b),life,t));
 world=root+turn*(VERTEX*vec3(1.35,.8,1.35)*s);
 VERTEX=world;
 NORMAL=turn*NORMAL;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 MODELVIEW_NORMAL_MATRIX=mat3(VIEW_MATRIX);
 fx=vec2(t,id);
}
void fragment(){
 float pale=dot(texture(paint,UV).rgb,vec3(.3,.5,.2));
 vec3 n=normalize(mat3(INV_VIEW_MATRIX)*NORMAL);
 vec3 body,shine;
 float rough;
 glacier(world,normalize(world-CAMERA_POSITION_WORLD),n,fx.y,.7,exp(-fx.x*5.)*.6,pale,body,rough,shine);
 ALBEDO=body*1.3+.03;
 ROUGHNESS=rough;
 SPECULAR=.7;
 EMISSION=shine;
}
