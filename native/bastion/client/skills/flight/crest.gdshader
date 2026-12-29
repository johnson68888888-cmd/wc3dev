// Existing carved feathers form two interlocking brass ribs on each side of the shoulder.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/flight/seraphic.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec3 tint;
varying vec4 light;
void vertex(){
 float id=UV2.x;
 float pair=mod(floor(id*.5),3.);
 float side=sideOf(id);
 float rank=floor(id/6.);
 float front=1.-step(1.5,rank);
 float u=.5-VERTEX.y;
 float s=.026+.521*u;
 if(rank==1.)s=.312+.59*u;
 if(rank==2.)s=.05+.782*u;
 float main=1.-abs(pair-1.);
 if(pair<.5)s*=.837;
 if(pair>1.5)s*=.806;
 vec3 p=shoulder(s,pair);
 vec3 axis=normalize(shoulder(s+.011,pair)-shoulder(s-.011,pair));
 vec2 lateral=normalize(vec2(-axis.y,axis.x));
 float length_by=.226+.084*main;
 float width=length_by*VERTEX.x*(1.-u*.47);
 float taper=smoothstep(.0,.17,s)*(1.-.64*smoothstep(.51,.83,s));
 p.xy+=lateral*(width+.004*main-.019*pow(u,3.));
 p.z+=VERTEX.z*length_by+taper*(mix(-.057,.071,front)+.008*rank);
 vec4 m=INSTANCE_CUSTOM;
 float born=opening(pair,.49,m);
 p=seraphic(p,pair,side,born,m);
 VERTEX=clearance(p,MODEL_MATRIX);
 float wave=halo(length(p.xy),pair,m.w);
 tint=COLOR.rgb;
 light=vec4(wave,abs(VERTEX.x),u,born);
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 vec3 base=texture(paint,UV).rgb;
 float facet=pow(unit(abs(dot(n,normalize(VIEW+vec3(.611,.936,.217))))),9.);
 float sun=abs(dot(n,normalize(mat3(VIEW_MATRIX)*vec3(.37,.819,.43))));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),2.273);
 float line=exp(-abs(base.r-base.b-.11)*18.);
 float clean=unit(.379*base.r+.584*base.g+.16*base.b);
 vec3 metal=mix(vec3(.053,.017,.006),vec3(.94,.403,.063),clean);
 metal=mix(metal,vec3(.761,.566,.359),line*.462);
 float pulse=light.x;
 ALBEDO=metal;
 ROUGHNESS=.241+.22*(1.-clean);
 METALLIC=.83;
 vec3 filigree=metal*(.16+.26*sun+.431*facet+line*.146);
 vec3 shine=vec3(2.786,1.61,.381)*(.191*rim+.42*facet+.527*pulse)*clean;
 EMISSION=(filigree+shine)*tint*light.w;
}
