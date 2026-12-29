// Groups of unevenly sized crystal splinters share a buried root. A soft wet band climbs up each facet as it thaws.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/pieces.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
uniform float half_height;
varying vec3 crystal;
varying vec4 uprise;
varying vec3 dye;

void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int i=int(UV2.x+.5);
 int j=i%3;
 vec4 group=draw_sample(int(fx.z)+i/3*71);
 vec4 seed=draw_sample(int(fx.z)+i*43+41);
 float age=fx.x-.081*group.z-.061*seed.w;
 float emerge=smoothstep(.0,.276,age);
 float thaw=smoothstep(.513+.13*seed.z,.934,age);
 float scale=.135+.358*pow(group.z,2.)+.061*seed.w;
 if(j!=0)scale*=.47+.36*seed.z;
 float angle=.63*seed.x;
 vec3 d=vec3(group.x,0.,group.y);
 vec3 side=cross(UP,d);
 vec3 axis=normalize(UP+d*(.18+.43*seed.z)+side*angle);
 vec3 wide=normalize(cross(axis,d));
 mat3 orientation=mat3(wide,axis,cross(wide,axis))*spin(UP,seed.w*TAU);
 float r=length(MODEL_MATRIX[0].xyz);
 float thickness=.56+.44*seed.w;
 vec3 ratio=vec3(thickness,1.,thickness);
 vec3 p=MODEL_MATRIX[3].xyz;
 p+=r*(d*(.43+.393*group.w)+side*angle*.21);
 p.y=bottom(p.xz,false);
 float height=emerge*(1.-thaw);
 float tip=.088*sin(PI*smoothstep(.13,.32,age));
 p+=scale*r*((height+tip-.516)*axis+orientation*(VERTEX*ratio)/(2.*half_height));
 p.y-=scale*r*.32*(1.-smoothstep(.0,.214,height));
 VERTEX=p;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 MODELVIEW_NORMAL_MATRIX=mat3(VIEW_MATRIX);
 NORMAL=normalize(orientation*(NORMAL/ratio));
 crystal=p;
 uprise=vec4(seed.z,emerge,thaw,fx.y);
 dye=COLOR.rgb;
}
void fragment(){
 vec3 face=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 vec3 n=normalize(mix(face,NORMAL,.29));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),2.);
 float gleam=abs(dot(face,normalize(vec3(-.41,.67,-.51))));
 vec2 uv=vec2(crystal.x+crystal.z*.419,crystal.y);
 float stria=surf(uv*vec2(17.6,3.)+uprise.x*7.31);
 float glint=pow(unit(1.-abs(stria-.62)*12.),5.);
 float mist=smoothstep(.0,.14,crystal.y-bottom(crystal.xz,false));
 vec3 base=texture(paint,UV).rgb;
 float wet=1.-.5*uprise.z;
 vec3 blue=mix(vec3(.006,.067,.183),vec3(.286,.674,.84),gleam*.61+stria*.39);
 ALBEDO=dye*blue*wet*(.52+.42*base);
 METALLIC=.36;
 ROUGHNESS=.142+.16*stria;
 vec3 edge=vec3(.68,1.38,2.31)*(rim*.7+glint*.58+pow(gleam,46.)*1.63);
 EMISSION=dye*(blue*(.39+stria*.52)+edge)*wet*(.38+.62*mist);
}
