// A cold axial stream, translucent rolling sheets and narrow crests. The pressure pulse travels with the water.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,depth_draw_never,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 trail;
varying vec4 state;
varying flat vec4 sample_id;
varying flat vec3 dye;
void vertex(){
 vec4 event=INSTANCE_CUSTOM;
 float n=VERTEX.z;
 float a=random2(vec2(n,72.19));
 float b=random2(vec2(n,11.31));
 float c=random2(vec2(n,1.67));
 float core=1.-step(.5,n);
 float hull=step(.5,n)*(1.-step(4.51,n));
 float head=event.x*(1.-(.086*a+.064*c)*(1.-smoothstep(.71,1.,event.x))*(1.-core));
 float x=head*UV.x;
 float time=event.y;
 float pulse=pow(.5+.5*cos(TAU*(2.383*time+.436*(1.-x))),5.);
 float roll=n*2.39996+(x*12.63-time*17.36)*(.841+.262*c);
 float turn=roll+.39*sin(x*21.7+a*TAU-time*18.62);
 turn+=(vl(vec2(x*8.197-time*9.72,b*77.46))-.5)*.811;
 float wide=(.167+.743*pow(x,.772))*(.917+.237*pulse);
 float distance_out=wide*(.293+.471*a+.154*sin(roll*.73))*(1.-core);
 vec2 swirl=vec2(cos(turn),sin(turn))*distance_out;
 vec2 ripple=vec2(sin(13.61*x-time*12.71),sin(x*9.3-time*8.171+.73));
 vec2 drift=swirl+ripple*wide*.087*sin(x*PI);
 vec4 eye=MODELVIEW_MATRIX*vec4(drift,x,1.);
 vec2 chord=MODELVIEW_MATRIX[2].xy;
 vec2 perp=normalize(vec2(chord.y,-chord.x)+.00001);
 float span=length(MODEL_MATRIX[0].xyz);
 float width=wide*mix(.067+.147*b,1.26,core)+hull*.291*wide;
 eye.xy+=(UV.y-.5)*perp*span*width;
 POSITION=PROJECTION_MATRIX*eye;
 trail=vec4(x,UV.y*2.-1.,pulse,turn);
 state=vec4(time,event.z,event.x,hull);
 sample_id=vec4(a,b,c,core);
 dye=COLOR.rgb;
}
void fragment(){
 float x=trail.x;
 float y=abs(trail.y);
 float time=state.x;
 vec2 phase=vec2(x*8.63-time*(12.43+sample_id.y*4.61),trail.y*.86+sample_id.x*53.4);
 float base=surf(phase);
 float foam=ridges(phase*vec2(2.7,1.7)+base*.461);
 float water=pow(max(0.,1.-y*y),1.71)*(.23+.927*base);
 float lace=smoothstep(.631,.917,.79*foam+.387*base);
 float filament=exp(-y*9.)*max(.0,sin(trail.w+.241)*.69+.47);
 float mist=(water*.31+lace*.54+filament*.57)*smoothstep(.168,.613,base);
 float crest=water*.39+filament*.33+lace*water*.197;
 float intensity=mix(mist,crest,state.w);
 intensity=mix(intensity,water*.569+.661*exp(-y*7.)+.214*lace*water,sample_id.w);
 float lip=mix(.886,.986,smoothstep(.68,1.,state.z));
 float cap=smoothstep(.0,.076,x)*(1.-smoothstep(lip,1.001,UV.x));
 vec3 blue=mix(vec3(.013,.136,.441),dye,.316+.534*base);
 vec3 ice=mix(blue,vec3(.674,1.263,1.45),sample_id.w*.481+.287*lace);
 ALBEDO=ice*(.72+trail.z*.433)*intensity*state.y*cap*(1.-smoothstep(.819,1.,y));
 ALPHA=1.;
}
