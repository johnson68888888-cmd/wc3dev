// A cut shears the two sides in opposite directions. The panes reflect the battlefield even as they tumble.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform sampler2D opaque:hint_screen_texture,repeat_disable,filter_linear;
uniform vec3 angle;
uniform vec3 offset;
varying flat vec4 info;
varying flat vec3 lens;
varying flat vec3 energy;
varying vec3 pigment;
varying flat vec3 plane_normal;
varying vec2 facet_pos;
varying float altitude;

vec3 roll(vec3 raw,vec3 axis,float th){
 return raw*cos(th)+sin(th)*cross(axis,raw)+(1.-cos(th))*dot(raw,axis)*axis;
}
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 pivot=vec3(UV2,.0);
 vec3 delta=VERTEX-pivot;
 float a=random2(UV2*13.71+3.82);
 float b=random2(UV2*22.47+9.11);
 float c=random2(UV2.yx*9.26-6.5);
 vec3 signed_cut=cos(angle)*pivot.y-sin(angle)*pivot.x-offset;
 vec3 cuts=abs(signed_cut);
 vec3 tangent=cos(angle)*pivot.x+sin(angle)*pivot.y;
 vec3 delay=tangent*vec3(.032,-.032,.032)+.143*cuts;
 vec3 pulse=smoothstep(vec3(-.008),vec3(.047),f.xyz-delay);
 vec3 near=(1.-smoothstep(vec3(.023),vec3(.21+.288*a),cuts))*pulse;
 float fault=max(near.x,max(near.y,near.z));
 float r=length(pivot.xy);
 float push=smoothstep(-.091,.0,f.w);
 float crack=unit(fault+.103*push+.724*smoothstep(.0,.083,f.w));
 float age=max(.0,f.w-.016-.047*r-.019*a);
 float broken=smoothstep(.0,.114,age);
 float speed=.733+.623*b;
 float flight=(.643*age+.151*(1.-exp(-age*19.73)))*speed;
 vec3 axis=normalize(vec3(a-.52,b-.47,c-.531));
 float spin=(a-.53)*(.039*crack+.051*push+flight*24.);
 vec3 v=roll(delta,axis,spin)*(1.-.003*crack-.126*broken);
 pivot.z+=(b-.5)*crack*(.017+.18*broken);
 pivot.xy*=1.-.041*push;
 // Shear the panes in opposite directions on either side of each cut before the final break.
 vec3 split=sign(signed_cut)*near;
 vec3 push_by=split*vec3(.039,-.047,.043);
 pivot.xy+=vec2(dot(cos(angle),push_by),dot(sin(angle),push_by))*(1.-smoothstep(.0,.21,age));
 pivot+=vec3(1.94*pivot.x+.42*(c-.5),.85*b+.92*pivot.y,.72*axis.z+.82*c)*flight;
 pivot.y-=1.71*age*age;
 vec2 world=(MODEL_MATRIX*vec4(pivot,1.)).xz;
 float floor_y=(terrain_at(world)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 float settle=1.-smoothstep(floor_y-.13,floor_y+.08,pivot.y);
 pivot.y=max(floor_y+.006,pivot.y);
 v.y*=1.-.98*settle;
 VERTEX=pivot+v;
 altitude=VERTEX.y-floor_y;
 vec3 facet=UV.x<-.5?vec3(-sin(UV.y),cos(UV.y),.0):vec3(.0,.0,1.);
 vec3 face=roll(facet,axis,spin);
 vec3 eye=normalize((MODELVIEW_MATRIX*vec4(face,.0)).xyz);
 plane_normal=eye;
 facet_pos=delta.xy;
 float spec=pow(unit(abs(dot(eye,normalize(vec3(-.48,.39,.75))))),43.);
 float twinkle=pow(unit(abs(dot(eye,normalize(vec3(.6,-.3,.41))))),33.);
 float fade=(1.-smoothstep(.521+.841*b,.974+.728*b,age))*(1.-smoothstep(.71,1.131,r));
 info=vec4(a,b,crack,fade*min(1.,crack*2.73));
 vec2 bias=vec2(dot(cos(angle),push_by),-dot(sin(angle),push_by))*.531;
 vec2 smear=eye.xy*(.021+.041*a)*crack+vec2(c-.46,b-.5)*crack*(.004+.023*broken);
 lens=vec3(smear+mix(bias,vec2(.0),broken),spec+.617*twinkle);
 energy=vec3(push,exp(-abs(f.w)*11.),broken);
 pigment=COLOR.rgb;
}
void fragment(){
 if(info.w<.002||altitude<.001)discard;
 float side=step(UV.x,-.5);
 float border=max(.0,UV.x)/max(fwidth(UV.x),.00001);
 float edge=1.-smoothstep(.093,1.281,border);
 float rim=edge*(1.-side*.91);
 float bevel=exp(-border*.27);
 vec2 where=clamp(SCREEN_UV+lens.xy,vec2(.01),vec2(.99));
 vec2 split=lens.xy*.115;
 vec3 map=texture(opaque,where).rgb;
 map.r=texture(opaque,where+split).r;
 map.b=texture(opaque,where-split).b;
 vec3 tint=mix(vec3(.163,.473,1.137),vec3(.669,.164,.943),info.x);
 float glow=.003+.031*info.z+.177*energy.y+.617*energy.z;
 float facing=.093+.907*lens.z;
 float glare=pow(info.y,5.);
 vec3 ray=reflect(-VIEW,plane_normal);
 float grazing=pow(unit(1.-abs(dot(plane_normal,VIEW))),3.);
 float sweep=dot(facet_pos,vec2(1.,-.61));
 float sky=unit(.423+.79*ray.y+.81*sweep);
 float reflected=smoothstep(.116,.917,sky)*.661+grazing*.361;
 float highlight=dot(facet_pos,vec2(1.27,.616))+.091*(info.x-.53);
 float streak=exp(-abs(highlight)*147.);
 float shoulder=exp(-abs(highlight-.014)*29.);
 float r=dot(lens.xy,lens.xy);
 float facet=unit(r*243.+facing*.31+.137);
 vec3 steel=mix(vec3(.008,.009,.046),vec3(.103,.217,.379),reflected);
 vec3 fill=map*(.986+.037*info.y);
 fill=mix(fill,steel+tint*.074*glare,facet*energy.z*(.381+.412*grazing));
 fill*=1.-.463*side;
 float glint=info.x*info.y+glare+.041;
 vec3 line=mix(tint,vec3(.737,.864,1.37),glare);
 line*=glow*(.317*rim+.114*bevel+.194*side)*glint;
 // A reflected strip crosses the face. Only the bevel can sustain a broad hot glint.
 float strip=.033+.161*shoulder+.389*streak;
 float light=(.062+.941*energy.z)*lens.z;
 vec3 flash=vec3(1.42,1.86,2.93)*light*(strip*(.69+.31*energy.x)+.913*rim+.237*side);
 float spectrum=.5+.5*sin(96.*highlight+ray.y*8.7);
 vec3 colour=mix(vec3(.083,.46,.961),vec3(.96,.14,.536),spectrum);
 vec3 prism=colour*energy.z*(.114*rim+.151*bevel*facet+.136*streak*grazing)*(.63+.37*glint);
 ALBEDO=fill+pigment*(line+flash+prism+.012*energy.z*tint*info.x);
 ALPHA=unit(info.w*(.691+.216*info.z+rim*.419-side*.124));
}
