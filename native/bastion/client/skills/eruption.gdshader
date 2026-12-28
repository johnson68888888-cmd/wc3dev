// A plunging blade compresses the hot air. Low lobes turn into ragged rising fire on either side.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 hot;
varying vec3 local;
varying vec3 tint;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z;
 float a=random2(vec2(id,.13));
 float b=random2(vec2(id,8.31));
 float c=random2(vec2(id,3.76));
 float d=random2(vec2(id,6.49));
 float v=UV.x;
 float w=UV.y*2.-1.;
 float t=max(0.,fx.y-.056*a*a);
 float span=.26+.61*d;
 float life=unit(t/span);
 float force=1.-exp(-17.6*t);
 float angle=2.4*VERTEX.z+.41*(b-.5);
 vec2 along=vec2(cos(angle),sin(angle));
 vec2 tangent=vec2(-along.y,along.x);
 float fold=broad(vec2(3.12*v+id-t*3.06,w*1.87+t*1.32))-.5;
 float flick=vl(vec2(4.92*v-t*3.38,w*3.11+id))-.5;
 float skirt=sin(v*2.82);
 float u=.213+.61*c+.37*d;
 float r=(.11+v*u+.269*skirt-.127*v*v+.24*fold+.065*flick)*force;
 float back=1.-smoothstep(.18,.99,life);
 float edge=1.-.81*w*w;
 float flume=(.13+.89*pow(a,1.46))*(.53+sin(v*PI)*.51+.42*life);
 float h=flume*(.04+.92*v)*(.31+.81*edge)+v*(.413*fold+.21*flick);
 float y=max(.01,h)*(.14+.86*force)*(.23+.77*back)+life*life*v*.29;
 vec2 p=along*r+tangent*(w*(.13+.31*b)*(.59+.61*skirt)+.126*fold)*force;
 vec2 at=(MODEL_MATRIX*vec4(p.x,.0,p.y,1.)).xz;
 float ground=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r;
 y+=(ground-MODEL_MATRIX[3].y)/max(.01,length(MODEL_MATRIX[1].xyz));
 VERTEX=vec3(p.x,y,p.y);
 local=vec3(2.71*v-t*3.46+3.11*b,w*1.27+11.43*d,fold);
 hot=vec4(life,force,fx.y,flick);
 tint=COLOR.rgb;
}
void fragment(){
 float v=UV.x;
 float w=abs(UV.y*2.-1.);
 vec2 uv=local.xy;
 float a=surf(uv+local.z);
 float b=surf(uv*1.82+1.43*a+vec2(-hot.z,hot.z*.87));
 float c=cloud(uv*5.48+2.42*b);
 float d=cloud(uv.yx*11.4+1.19*c-hot.z*3.71);
 float f=.42*a+.24*b+.19*c+.15*d+.16*hot.w;
 float heat=f-.32*v*v-.29*w*w-.368*hot.x;
 float tip=pow(unit(1.-abs(heat-.291)*14.),2.71);
 float mass=smoothstep(-.04,.171,heat);
 float k=windowed(UV.y,.21)*windowed(v,.16)*smoothstep(.0,.39,hot.y)*(1.-smoothstep(.36,.97,hot.x));
 vec3 flame=mix(vec3(.18,.021,.003),vec3(1.47,.183,.002),smoothstep(.14,.374,heat));
 flame=mix(flame,vec3(4.61,1.44,.031),smoothstep(.26,.43,heat));
 flame=mix(flame,vec3(6.1,3.1,.47),smoothstep(.41,.56,heat));
 flame+=vec3(2.1,.513,.037)*tip;
 ALBEDO=tint*flame*k*mass*(.31+.51*b);
 ALPHA=k*.91*mass;
}
