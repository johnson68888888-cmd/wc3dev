// Jets curl away from the impact, stretch to a thin neck, break apart and run down into the pool.
shader_type spatial;
render_mode cull_disabled,blend_mix,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 ink;
varying float mask;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j,f.w));
 float c=random2(vec2(.571,j));
 float d=random2(vec2(3.82,j));
 float phi=TAU*d+.17*sin(9.*d);
 float t=f.x-.16*a-.416*pow(c,3.);
 float span=.39+.65*a;
 float u=unit((t-.23*UV.x)/span);
 float r=mix(.069,.93,c)*mix(.07,1.,u);
 float taper=.637+.47*sin(1.53*u+3.*a);
 float w=(.008+.19*pow(c,5.))*sqrt(max(.0,1.-u))*taper*(.28+.75*UV.x);
 float lift=(.18+.846*a*a)*(1.-.53*c);
 float h=lift*4.*u*(1.-u);
 vec2 ray=vec2(cos(phi),sin(phi));
 vec2 x=r*ray+vec2(ray.y,-ray.x)*(UV.y-.5)*w;
 vec2 here=(MODEL_MATRIX*vec4(x.x,.0,x.y,1.)).xz;
 h+=(terrain_at(here)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=vec3(x.x,h+.032+.31*w*sin(PI*UV.y),x.y);
 ink=COLOR.rgb*(vec3(.113,.63,.049)+vec3(.81,1.16,.19)*(.17+c*c*.54));
 mask=windowed(u,.123)*windowed(UV.x,.22);
}
void fragment(){
 float n=cloud(UV*vec2(4.,1.6));
 float bright=pow(abs(UV.y-.5)*2.,2.);
 ALBEDO=ink*(.37+1.32*bright+n*.4);
 ALPHA=mask*smoothstep(.12,.541,n+.083)*windowed(UV.y,.137);
}
