// The raven sculpture fans out into a hooked silhouette. Amethyst fire travels along individual quills.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://two_sided.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bump:hint_normal,filter_linear_mipmap_anisotropic;
varying vec3 local;
varying vec3 shade;
varying flat vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 local=VERTEX;
 shade=COLOR.rgb;
 float angle;
 VERTEX=clearance(raven(VERTEX,fx,angle),MODEL_MATRIX);
 NORMAL.xy=turn2(NORMAL.xy,angle);
}
void fragment(){
 vec3 base=texture(paint,UV).rgb;
 float n=surf(local.xy*14.+local.zy*3.);
 float u=length(local.xy);
 float edge=fx.y*1.44-.79*u-.45+.26*(n-.5);
 if(edge<0.)discard;
 vec2 relief=texture(bump,UV).xy*2.-1.;
 NORMAL=visible_relief(VERTEX,normalize(NORMAL),VIEW,UV,relief*.83,.05);
 float lum=dot(base,vec3(.24,.59,.17));
 float bronze=smoothstep(.016,.141,base.r-base.b);
 float leaf=cloud(local.xy*vec2(7.33,18.7)+vec2(.14,local.z*2.3));
 float side=pow(unit(dot(NORMAL,normalize(mat3(VIEW_MATRIX)*vec3(.57,.66,.86)))*.5+.53),4.);
 float sleeve=pow(unit(1.-abs(dot(VIEW,NORMAL))),1.81);
 float shimmer=smoothstep(.21,.85,leaf+.371*side);
 float stroke_light=pow(1.-unit(abs(dot(VIEW,NORMAL))),3.1);
 float gleam=impact(fx.w);
 float barb=smoothstep(.43,.62,u-.123*local.y+.063*(n-.5));
 float fire=surf(local.xy*vec2(13.2,5.7)+vec2(-fx.x*1.29,4.31*fx.x)+3.1*relief);
 float front=1.-smoothstep(.0,.11,abs(u-.19-1.19*(fx.w+.43)));
 float heat=barb*smoothstep(.25,.74,fire+lum*.234)*(.52+1.64*gleam)+front*.733;
 heat+=(1.-smoothstep(0.,.084,edge))*step(.001,fx.y);
 vec3 soot=vec3(.009,.006,.023)+lum*vec3(.146,.121,.254);
 vec3 cold=mix(vec3(.006,.004,.034),vec3(.047,.101,.142),side);
 vec3 scale=mix(vec3(.049,.014,.004),vec3(1.13,.49,.133),unit(.193+lum+.62*side));
 ALBEDO=mix(soot+cold*(.071+.31*shimmer),scale,bronze);
 ROUGHNESS=.436-.14*bronze-.113*side;
 METALLIC=.231+.57*bronze;
 vec3 gold=bronze*(.23+.36*lum+front*.91+.7*side)*vec3(1.5,.633,.116);
 vec3 ember=mix(vec3(.19,.012,.573),vec3(1.73,.34,3.49),unit(heat*.71));
 vec3 glint=mix(vec3(.053,.113,.196),vec3(.283,.076,.614),leaf);
 float feather=.037+.163*sleeve+.396*stroke_light+.13*side*lum;
 EMISSION=shade*(gold+ember*heat+glint*feather+(.016+.057*side)*lum*shimmer);
}
