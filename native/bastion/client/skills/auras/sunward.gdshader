// Bowed kite shields of amber light. A swept wing and a four-point star are cut into the glass.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,depth_draw_never,shadows_disabled,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
varying vec3 tint;
varying vec4 data;
varying vec2 glass;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float t=f.y;
 float h=random2(vec2(i+f.z,2.71));
 float phase=t*.73+f.z*.41+i*1.571+.17*sin(i*3.82+t*.93);
 float breath=.5+.5*sin(t*3.1+i*1.47);
 float x=UV.y*2.-1.;
 float y=UV.x;
 float w=unit(.021+2.02*y-.99*y*y);
 w*=1.-.116*smoothstep(.83,1.,y);
 float width=.243*w;
 float top=1.-.12*abs(x)+.053*x*x-.038*sin(abs(x)*PI);
 float rise=.491+.081*h+.037*breath;
 vec3 normal=radius_at(phase);
 vec3 side=vec3(normal.z,0.,-normal.x);
 float z=.709+.056*h+.048*breath-.094*x*x*w+.054*(.5-y);
 float open=smoothstep(.0,.84,f.w);
 vec3 p=z*normal+side*x*width*(.56+.44*open);
 p.y=.334+(y*top-.5)*rise*open+.045*sin(phase*3.+t);
 VERTEX=p;
 glass=vec2(x*w,y*top);
 vec3 view=normalize(CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz);
 float front=dot(normal,normalize(vec3(view.x,.0,view.z)));
 float thin=1.-.927*smoothstep(.751,.976,front);
 data=vec4(f.w*thin,t,breath,h);
 tint=COLOR.rgb;
}

float line(float d,float width){
 float pix=max(.0001,fwidth(d));
 return (1.-smoothstep(width,width+pix,abs(d)))*.91+.42*exp(-abs(d)*61.);
}

void fragment(){
 vec2 at=vec2(abs(glass.x),glass.y);
 float x=abs(2.*UV.y-1.);
 float y=UV.x;
 float dist=min(min(1.-y,y),(1.-x)*.45);
 float rim=line(dist-.012,.007)+.61*line(dist-.043,.0015);
 float grain=surf(glass*vec2(3.1,7.7)+data.w*6.2);
 float facets=abs(fract(at.y*12.+at.x*2.45)-.5);
 float gold=smoothstep(.19,.71,grain)*(.46+.56*data.z);
 float inset=max(at.x*.86-abs(at.y-.468)*.57,abs(at.y-.468)*1.89);
 float chips=line(inset-.65,.0016)*smoothstep(.42,.72,grain);
 float fy=at.y-.553;
 float split=at.x+.55*abs(fy);
 float spine=max(at.x*(1.28+4.71*abs(fy)),abs(fy)*1.16+at.x*.42);
 float star=min(spine-.18,split-.11);
 float jewel=1.-smoothstep(.135,.144,at.x+abs(fy)*1.91);
 float cut=line(star,.003)+.56*line(at.x*.36+.42*abs(fy)-.134,.003);
 float long_tip=1.-smoothstep(.146,.148,1.19*at.x+.411*abs(fy));
 float light=max(long_tip,smoothstep(.0,.059,-star));
 float wing=fy-.073-.27*at.x+.13*sin(at.x*3.);
 float feathers=fract(wing*14.3);
 float flare=smoothstep(.064,.32,at.x)*(1.-smoothstep(.47,.671,at.x));
 float plumes=step(-.231,wing)*step(wing,.0)*flare*pow(feathers,1.48);
 float flash=exp(-square(8.*(glass.y+.13*glass.x-.5-.51*sin(data.y*2.73+data.w*5.3))));
 float sun=exp(-length(vec2(at.x*.5,fy))*11.);
 float spike=exp(-abs(fy+.009)*134.)*(1.-smoothstep(.0,.73,x));
 vec3 amber=vec3(.667,.247,.033);
 vec3 bright=vec3(2.91,1.53,.384);
 vec3 hot=vec3(3.61,2.77,1.24);
 float ink=windowed(y,.077)*windowed(UV.y,.16);
 float pattern=ink*(cut*.56+plumes*1.61+light*.7+chips*.43);
 vec3 face=amber*(.144+.41*grain+.096*facets+.24*flash+.24*sun);
 vec3 frame=bright*(.33+.53*gold)*(rim+pattern);
 vec3 heart=hot*(jewel+.74*spike+.41*sun+flash*(rim*.73+.084));
 ALBEDO=tint*(face+frame+heart)*data.x;
 ALPHA=unit(.153+.193*grain+.27*rim+.19*pattern)*data.x;
}
