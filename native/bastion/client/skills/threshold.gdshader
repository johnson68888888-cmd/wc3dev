// Two oppositely moving curtains mask a long inset throat. The centre lags the stone frame.
shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying vec3 hue;
varying vec3 look;
void vertex(){
 hue=COLOR.rgb;
 f=INSTANCE_CUSTOM;
 look=normalize(transpose(mat3(MODELVIEW_MATRIX))*(-MODELVIEW_MATRIX[3].xyz));
}
void fragment(){
 vec2 p=UV*2.-1.;
 float r=length(p);
 if(r>.994)discard;
 float t=f.x;
 float n=surf(p*3.83+vec2(f.z,t*.66));
 float rim=1.-smoothstep(.79,.966,r+.091*(n-.46));
 float gap=unit(f.w*1.31-abs(p.x)*.21+.12*(n-.53));
 p+=.34*look.xy*(1.-r)*(1.-r);
 float a=atan(p.y,p.x+.00001)+1.77*log(r+.117)+t*1.81;
 vec2 arc=vec2(cos(a),sin(a));
 float bands=cloud(arc*2.361+vec2(r*5.26-t*2.63,r*3.77));
 float layer=cloud(arc*6.371+vec2(-t*1.09,r*14.92-t*1.61)+n*2.);
 float fine=cloud(arc*13.1+layer*1.3+r*21.71-t*2.);
 float slit=pow(unit(1.-abs(bands+.24*layer+.083*fine-.614)*6.81),3.);
 float depth=pow(unit(r+.26*(n-.61)),1.42);
 float tongue=pow(unit((bands*.79+layer*.47+fine*.14)*.91),3.47);
 vec3 teal=mix(vec3(.008,.019,.038),vec3(.018,.327,.266),depth);
 vec3 flame=vec3(.091,1.76,1.14)*(tongue*.89+slit*.48)*depth;
 flame+=vec3(.17,1.61,1.15)*pow(unit(r+.22*(fine-.44)),5.);
 vec3 fog=vec3(.067,.107,.31)*n*(1.-depth);
 ALBEDO=hue*(teal*.61+flame+fog*.67)*gap;
 ALPHA=gap*rim;
}
