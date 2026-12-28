shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec2 at;
varying vec3 dye;
varying vec4 fx;
varying float r;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 r=length(VERTEX.xz);
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.047-MODEL_MATRIX[3].y;
}
void fragment(){
 float n=surf(at*3.12);
 float grit=cloud(at*18.71);
 float v=abs(UV.x+.71*(n-.5)+.28*(grit-.5));
 float line=1.-smoothstep(.02,.11+grit*.11,v);
 float outer=pow(unit(1.-v),3.);
 float k=unit(1.-UV.y*.67);
 float power=smoothstep(.0,.24,fx.y-r*.159)*(1.-smoothstep(.39,.91,fx.w));
 float orange=.2+.87*smoothstep(.29,.66,n+.14*grit);
 float flicker=.53+.86*cloud(at*1.78+fx.y*1.7);
 ALBEDO=dye*(vec3(3.9,1.24,.14)*line+vec3(.86,.11,.012)*outer)*k*orange*flicker;
 ALPHA=power;
}
