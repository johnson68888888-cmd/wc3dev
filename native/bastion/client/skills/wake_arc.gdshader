// A spinning shear front. Short broken ribbons travel tangentially, then dissipate against the ground.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec3 dye;
varying vec4 fx;
varying vec4 flow;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z+.81*fx.z;
 float a=random2(vec2(id,4.72));
 float b=random2(vec2(id,.87));
 float c=random2(vec2(id,2.69));
 float v=UV.x;
 float w=UV.y*2.-1.;
 float t=fx.y;
 float angle=VERTEX.z*2.4+(v-.51)*(.86+1.713*c)+t*(4.27+2.43*b)+.43*a;
 float rough=vl(vec2(7.13*v-t*8.,id+w*.13))-.5;
 float tear=vl(vec2(21.41*v-14.*t,id))-.5;
 float r=.78+.29*a+.11*v+.17*rough+.041*tear+w*(.13+.19*c);
 vec2 p=vec2(cos(angle),sin(angle))*r;
 vec2 at=(MODEL_MATRIX*vec4(p.x,0.,p.y,1.)).xz;
 float ground=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r;
 float fall=1.-smoothstep(.02,.34,t);
 float h=.028+.137*fall+.147*b*w+.091*(rough+.44*tear);
 h+=.047*sin(3.*angle+t*7.14)+.031*c;
 h+=(ground-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=vec3(p.x,h,p.y);
 flow=vec4(11.43*v-14.91*t,w*4.3+41.*a,rough,c);
}
void fragment(){
 float w=2.*UV.y-1.;
 float v=UV.x;
 float noise=surf(flow.xy+flow.z);
 float n=cloud(flow.xy*3.17+noise*.94);
 float crack=pow(unit(1.-abs(w+.116*(noise-.5)+.11*flow.z)*13.),3.);
 float seam=pow(unit(1.-abs(w+.36-.41*noise)*4.76),4.);
 float cloudlet=smoothstep(.29,.72,noise+.34*(n-.51));
 vec3 hue=mix(vec3(.27,.086,1.67),vec3(.11,.49,2.14),flow.w);
 vec3 sweep=(.11*cloudlet+.41*seam)*hue+vec3(2.72,1.83,4.41)*crack;
 ALBEDO=dye*sweep*(.43+1.47*noise)*fx.w;
 ALPHA=windowed(v,.23)*pow(unit(1.-abs(w)),1.83);
}
