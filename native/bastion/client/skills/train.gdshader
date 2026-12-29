// Each ribbon is a cupped rectrix, with a dark red vane and a gold eye at the end of the shaft.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/vermillion.gdshaderinc"
varying vec3 hue;
varying vec3 sun;
varying vec3 data;
void vertex(){
 float id=VERTEX.z;
 vec4 f=INSTANCE_CUSTOM;
 VERTEX=plume_tail(id,UV.x,UV.y*2.-1.,f);
 hue=COLOR.rgb;
 sun=mat3(VIEW_MATRIX)*vec3(.47,.732,.482);
 data=vec3(f.x,random2(vec2(id,4.731)),floor(id/9.));
}
void fragment(){
 float u=UV.x;
 float v=UV.y*2.-1.;
 float w=abs(v);
 float bend=u-w*(.067+.042*sin(u*11.));
 float barb=sin(bend*184.11+3.173*sin(u*19.91)+data.y*34.17);
 vec2 uv=vec2(bend*42.,data.y*73.1+v*.52);
 float pluck=smoothstep(.612,.971,cloud(uv)+.318*barb);
 if(w+.573*pluck+.06*barb>.974)discard;
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 float lit=.412+.56*unit(dot(NORMAL,sun));
 float heat=surf(vec2(4.91*bend-data.x*1.3,v+31.7*data.y));
 float hair=cloud(uv*3.26);
 float shaft=exp(-w*31.)*(1.-smoothstep(.62,.799,u));
 float eye=length(vec2(v*(1.54+.167*cos(39.*u)),(u-.755)*10.617));
 float outline=1.-smoothstep(.061,.124,abs(eye-.879));
 float rim=smoothstep(.693,.998,w+.183*pluck+.062*barb);
 float tip=smoothstep(.672,.91,u+.04*w);
 float line=unit(.861*shaft+.813*outline+.62*rim+.471*tip)*(.732+.418*hair+.19*barb);
 float burn=unit(.13+.35*heat+.29*line+.164*hair+.146*tip+.076*data.z);
 vec3 red=mix(vec3(.069,.001,.003),vec3(.931,.043,.004),unit(.51*heat+.356*hair+.217*sign(v)));
 vec3 dye=mix(red,vec3(1.793,.635,.064)*lit,line);
 vec3 jewel=mix(vec3(.021,.018,.042),vec3(.009,.293,.27),smoothstep(.046,.631,eye));
 float spot=(1.-smoothstep(.562,.646,eye))*(1.-step(.5,data.z))*smoothstep(.13,.423,data.y);
 ALBEDO=mix(.532*dye,jewel,spot)*hue;
 EMISSION=mix(dye*.193+coals(burn)*(.043+.42*line+.154*tip),jewel*.893,spot)*hue;
 METALLIC=.317;
 ROUGHNESS=.412;
 SPECULAR=.092;
}
