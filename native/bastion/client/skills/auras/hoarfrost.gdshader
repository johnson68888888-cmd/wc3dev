// Groups of unevenly sized crystal splinters share a buried root. A soft wet band climbs up each facet as it thaws.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/pieces.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
uniform float half_height;
varying vec3 crystal;
varying vec3 inner;
varying vec3 light;
varying vec2 depth;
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
 vec3 drift=normalize((INV_VIEW_MATRIX[3].xyz-p)*orientation);
 vec3 raw=VERTEX/(half_height*2.);
 inner=raw+drift*(.091+.045*sin(raw.y*4.81));
 depth=vec2(unit(raw.y+.5),seed.w);
 light=normalize(mat3(VIEW_MATRIX)*vec3(-.327,.824,.469));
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
 vec3 n=normalize(mix(face,NORMAL,.217));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),2.13);
 float ray=unit(abs(dot(face,light)));
 float gloss=unit(abs(dot(n,normalize(light+VIEW))));
 vec2 uv=vec2(crystal.x+crystal.z*.419,crystal.y);
 float stria=surf(uv*vec2(17.6,3.)+uprise.x*7.31);
 vec2 parallax=inner.xy+inner.z*vec2(.483,.31);
 float seam=surf(parallax*vec2(11.4,3.13)+depth.y*7.313);
 float secondary=cloud(parallax*vec2(23.6,9.23)+.241*stria+depth.y*2.91);
 float cut=seam+.123*secondary;
 float split=exp(-abs(cut-.616)*69.);
 float hair=exp(-abs(secondary-.417)*47.);
 float ice=smoothstep(.0,.163,crystal.y-bottom(crystal.xz,false));
 vec3 base=texture(paint,UV).rgb;
 float wet=1.-.636*uprise.z;
 float hue=.36*ray+.33*stria+.31*seam;
 float wave=abs(depth.x-.419-.301*sin(.74*uprise.w+depth.y*TAU));
 float glow=exp(-wave*16.);
 float frost=smoothstep(.587,1.,depth.x-.24+.431*secondary);
 float scatter=pow(hue,1.81);
 vec3 blue=mix(vec3(.001,.023,.124),vec3(.149,.64,.893),scatter);
 blue=mix(blue,vec3(.559,.839,1.051),frost);
 float shard=split*(.21+.69*seam)+.146*hair+.114*pow(ray,9.);
 vec3 mantle=vec3(.209,.749,1.218)*shard*wet;
 mantle+=vec3(.32,1.107,1.433)*glow*(.091+.31*hair+.37*split);
 ALBEDO=dye*blue*(.367+.431*base+.417*wet);
 METALLIC=.471-.36*frost;
 ROUGHNESS=.073+.131*stria+.13*frost;
 float sparkle=pow(gloss,83.)+pow(ray,61.)*.71;
 vec3 edge=vec3(.753,1.497,2.317)*(rim*.619+sparkle*(1.59+.64*glow));
 vec3 light_in=blue*(.11+.52*stria+.31*wet)+mantle+edge;
 EMISSION=dye*(light_in*wet*(.29+.71*ice)+vec3(.122,.384,.788)*pow(1.-ice,1.39)*uprise.y);
}
