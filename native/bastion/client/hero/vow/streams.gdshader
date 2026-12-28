// Light that leaves the ground round a hero and winds into the weapon he holds up. Every strand is thin, breaks up along
// its way and runs faster and faster. Axes: x is the way to the weapon. Custom: seconds, seconds of the gathering, seed, reach.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec3 dye;
varying vec2 at;
varying vec3 own;
vec3 way(float f,vec3 foot,vec3 tip,vec3 side,float bend){
 vec3 p=mix(foot,tip,pow(f,1.25));
 p.y=mix(foot.y,tip.y,f*f*(1.6-.6*f));
 return p+side*sin(f*PI)*bend+vec3(0.,sin(f*PI)*.25,0.);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.71;
 vec4 v=vec4(random2(vec2(id,3.1)),random2(vec2(id,.77)),random2(vec2(id,5.3)),random2(vec2(id,1.9)));
 float u=unit(fx.x/fx.y);
 float turn=VERTEX.z*2.39996+fx.z;
 vec3 dir=vec3(sin(turn),0.,cos(turn));
 vec3 mid=MODEL_MATRIX[3].xyz,tip=mid+MODEL_MATRIX[0].xyz;
 vec3 foot=mid+dir*fx.w*(.45+.55*v.x);
 foot.y=textureLod(terrain,foot.xz/float(textureSize(terrain,0).x)+.5,0.).r+.04;
 // Its own clock: they come home one after another, the last just before the blow.
 float start=.62*v.y;
 float go=unit((u-start)/(.26+.1*v.z));
 float head=pow(go,1.7),tail=max(0.,head-(.3+.3*v.z)*(1.-.5*go));
 float f=mix(tail,head,UV.x);
 vec3 side=vec3(dir.z,0.,-dir.x);
 float bend=(.7+1.1*v.w)*(v.z>.5?1.:-1.)*.8+.3*sin(fx.x*3.+id);
 vec3 p=way(f,foot,tip,side,bend),q=way(min(1.,f+.02),foot,tip,side,bend);
 vec4 a=VIEW_MATRIX*vec4(p,1.),b=VIEW_MATRIX*vec4(q,1.);
 vec2 along=normalize(b.xy-a.xy+vec2(1e-5));
 float wide=(.011+.03*v.w*v.w)*sin(PI*pow(UV.x,1.6))*(1.-.75*f);
 a.xy+=vec2(-along.y,along.x)*(UV.y-.5)*2.*wide;
 POSITION=PROJECTION_MATRIX*a;
 dye=COLOR.rgb;
 at=vec2(f*fx.w*1.6+id*3.1,UV.y);
 own=vec3(go<=0.||go>=1.?0.:1.,UV.x,smoothstep(0.,.12,f)*(1.-.5*smoothstep(.9,1.,f)));
}
void fragment(){
 float across=abs(UV.y*2.-1.);
 float torn=cloud(vec2(at.x*2.2,at.y*1.5));
 float body=pow(max(0.,1.-across),1.5)*smoothstep(.25,.6,torn+.35*own.y);
 ALBEDO=(dye*body+vec3(1.)*max(dye.r,max(dye.g,dye.b))*.35*pow(max(0.,1.-across),7.)*own.y)*own.x*own.z;
}
