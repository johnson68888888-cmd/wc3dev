// Existing basalt meshes dress the distant rim. The boundary stays visible against the flash.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D mineral:source_color,filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 point;
varying vec3 steep;
void vertex(){
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 float k=broad(p.xz*.37);
 float tip=smoothstep(.0,.24,VERTEX.y);
 VERTEX.xz*=1.-tip*(.133+.18*k);
 VERTEX.x+=.068*tip+.064*(k-.48);
 VERTEX.y+=.324*(k-.51)+.217*(vl(p.xz*.791)-.5)+.109*(vl(p.xz*1.673)-.5);
 point=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 steep=normalize(MODEL_NORMAL_MATRIX*NORMAL);
}
void fragment(){
 float grit=field(point*vec3(.72,.19,.72));
 vec3 n=normalize(steep+vec3(grit-.5,.62*(cloud(point.xy*1.31)-.55),.27-grit));
 vec3 p=point*.19;
 vec3 a=texture(mineral,p.xy).rgb;
 vec3 b=texture(mineral,p.zy).rgb;
 float l=length(mix(a,b,abs(n.x)));
 float rim=pow(unit(1.-abs(dot(n,normalize(CAMERA_POSITION_WORLD-point)))),1.62);
 float seam=surf(vec2((p.x+p.z)*3.91-p.y*1.4,p.y*.63));
 float shade=(.37+.53*grit+.23*l)*(.626+1.11*seam);
 ALBEDO=vec3(.019,.024,.033)*shade;
 ROUGHNESS=.81;
 SPECULAR=.12;
 NORMAL=normalize(mat3(VIEW_MATRIX)*n);
 EMISSION=vec3(.029,.029,.049)*shade*(.193+.19*rim+.311*unit(n.y));
}
