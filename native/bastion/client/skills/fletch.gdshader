// Paired pinions gather light from both limbs of the bow. Each feather folds towards the accelerating shaft.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_add,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec4 fx;
varying vec3 detail;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z;
 float a=random2(vec2(id,fx.z));
 float b=random2(vec2(id,1.43));
 float c=random2(vec2(id,.92));
 float u=UV.x;
 float w=UV.y*2.-1.;
 float sign_y=mod(id,2.)*2.-1.;
 float fold=1.-smoothstep(-.038,.127,fx.y);
 float k=smoothstep(.0,.34,fx.x-.62*a);
 float span=(.39+.53*a)*k;
 float tilt=(b-.5)*.67;
 float curve=.21*sin(u*PI)+.21*sin(u*6.1+fx.y*7.1)*c;
 float y=sign_y*span*(1.-u)*(.78+.54*c+.19*curve);
 float r=(.017+.08*b)*w*sin(PI*u);
 float z=.83-.89*a-.47*b+1.23*u*(.33+a)+.26*curve;
 z=mix(z,1.18,u*u);
 vec2 fil=vec2(sin(tilt),cos(tilt))*(y+r);
 VERTEX=vec3(fil*fold,z+.33*(1.-fold));
 detail=vec3(k,fold,id);
}
void fragment(){
 float x=UV.x;
 float y=abs(UV.y*2.-1.);
 float m=cloud(vec2(x*11.3-fx.y*8.27-y*.71,detail.z+UV.y*.81));
 float fringe=pow(unit(m+.173),3.)*pow(unit(1.-y),1.4);
 float shaft=exp(-y*23.)*(.23+m);
 ALBEDO=dye*(vec3(1.49,.52,.062)*fringe+vec3(2.37,1.46,.41)*shaft);
 ALPHA=windowed(x,.27)*fx.w*detail.x*.48;
}
