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
 float bronze=smoothstep(.033,.208,base.r-base.b);
 float stroke_light=pow(1.-unit(abs(dot(VIEW,NORMAL))),3.1);
 float gleam=impact(fx.w);
 float barb=smoothstep(.43,.62,u-.123*local.y+.063*(n-.5));
 float fire=surf(local.xy*vec2(13.2,5.7)+vec2(-fx.x*1.29,4.31*fx.x)+3.1*relief);
 float front=1.-smoothstep(.0,.11,abs(u-.19-1.19*(fx.w+.43)));
 float heat=barb*smoothstep(.29,.74,fire+lum*.15)*(.68+1.98*gleam)+front*.69;
 heat+=(1.-smoothstep(0.,.084,edge))*step(.001,fx.y);
 vec3 soot=vec3(.008,.007,.023)+lum*vec3(.135,.094,.234);
 ALBEDO=mix(soot,lum*vec3(.55,.23,.062),bronze);
 ROUGHNESS=.47-.17*bronze;
 METALLIC=.24+.57*bronze;
 vec3 gold=bronze*(.24+.31*lum+front*.77)*vec3(1.38,.59,.083);
 vec3 ember=mix(vec3(.24,.026,.763),vec3(1.72,.49,3.27),heat*.84);
 EMISSION=shade*(gold+ember*heat+stroke_light*vec3(.18,.105,.382)+.058*lum);
}
