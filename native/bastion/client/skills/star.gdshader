// Uneven molten cells rotate with the surface. Sample in object space to avoid a UV seam at the poles.
shader_type spatial;
render_mode unshaded,cull_back,depth_prepass_alpha,blend_mix,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 cell;
varying vec4 fx;
varying vec3 tint;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float angle=.731*t+VERTEX.y*.297;
 cell=VERTEX;
 cell.xz=mat2(vec2(cos(angle),-sin(angle)),vec2(sin(angle),cos(angle)))*cell.xz;
 vec2 p=cell.xy*4.61+cell.z*2.41+fx.z;
 float bump=broad(p+vec2(t*.34,-t*.89));
 float fine=vl(p*2.71+vec2(.0,-t*.51)+1.41*bump);
 VERTEX*=1.+.086*(bump-.5)+.039*(fine-.5);
 tint=COLOR.rgb;
}
void fragment(){
 float t=fx.y;
 // Differential rotation drags hot gas into tilted folds. Use the actual sphere, including at the poles.
 vec3 p=cell;
 float tilt=.816+.118*sin(t*2.8+p.y*1.3);
 p.xy=mat2(vec2(cos(tilt),sin(tilt)),vec2(-sin(tilt),cos(tilt)))*p.xy;
 float winds=.94+t*1.074+.39*sin(p.y*6.14+t*2.81);
 float latitude=1.-.31*p.y*p.y;
 float drift=winds*latitude;
 p.xz=mat2(vec2(cos(drift),sin(drift)),vec2(-sin(drift),cos(drift)))*p.xz;
 float rim=1.-unit(dot(NORMAL,VIEW));
 vec3 wind=vec3(.0,-.31*t,.41*t);
 float eddy=field(p*1.64+wind+fx.z*.017)-.5;
 float curl=field(p.zyx*3.17+wind.yzx+1.32*eddy)-.5;
 vec3 q=p*vec3(1.69,4.013,1.49)+vec3(.0,.043,-.129)*fx.z;
 q.y+=2.21*eddy+1.32*curl+sin(p.x*4.71+p.y*2.17+t*4.19)*.421;
 float heave=sin(p.z*6.31-p.y*4.53-1.82*t+eddy*2.7);
 q.y+=.24*heave;
 q.x+=1.36*curl+t*1.27;
 float soft=field(q-.53*wind);
 float band=sin(q.y*3.79+4.13*soft+1.061*t);
 vec3 thin=q*vec3(2.03,3.71,1.47)+1.71*soft;
 float f=field(thin+wind*3.12);
 float tail=field(thin*2.87+2.43*f-3.36*wind);
 float fine=field(thin*4.81+1.36*tail+4.16*wind);
 float fiber=sin(31.14*q.y+12.31*f+11.43*tail+t*5.1);
 float heat=.339*soft+.302*f+.136*tail+.213*(.5+.5*band)+.19*eddy+.087*rim;
 heat+=.106*(fine-.51)+.024*fiber+.014*heave;
 float thread=unit(1.-abs(.554-heat)*51.);
 vec3 hot=mix(vec3(.471,.024,.002),vec3(1.566,.117,.004),smoothstep(.31,.486,heat));
 hot=mix(hot,vec3(3.41,.61,.039),smoothstep(.462,.598,heat));
 hot=mix(hot,vec3(5.47,2.42,.627),smoothstep(.61,.741,heat));
 hot+=vec3(1.61,.491,.068)*square(thread)*(.31+f);
 float veil=pow(unit(1.-abs(q.y+.071*tail+.174*heave-2.04)*9.),2.);
 hot+=vec3(1.37,.553,.111)*veil*(.63+fine);
 hot+=vec3(1.99,.61,.083)*rim*rim*(.36+1.37*tail);
 float k=fx.w;
 float age=smoothstep(.53,1.15,t);
 ALBEDO=tint*hot*(.33+.67*k)*mix(vec3(1.),vec3(1.,.76,.65),age);
 ALPHA=smoothstep(.0,.38,k)*smoothstep(.0,.28,k-.9*(.56-heat));
}
