// Thirteen pins on each arched spar. The free end seats inside the moving pommel of its own sword.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/flight/armature.gdshaderinc"
const vec2 pin[13]=vec2[](
 vec2(.357,.321),vec2(.948,.257),vec2(.863,.324),vec2(.829,.348),vec2(.754,.366),
 vec2(.657,.363),vec2(.534,.354),vec2(.393,.307),vec2(.221,.181),vec2(.252,.219),
 vec2(.317,.282),vec2(.161,.126),vec2(.277,.246));
varying vec3 tint;
varying vec3 state;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float s=sign(f.z);
 vec2 joint=pin[int(abs(f.z)+.5)-1];
 vec3 right=MODEL_MATRIX[0].xyz;
 vec3 tip=MODEL_MATRIX[1].xyz;
 vec3 forward=MODEL_MATRIX[2].xyz;
 float scale=length(forward);
 float seated=length(right)/scale;
 right/=seated;
 vec3 up=normalize(cross(forward,right))*scale;
 mat3 frame=mat3(right*s,up,forward);
 vec3 mount=rail_at(joint.x,joint.y,.0,f.x,f.w);
 vec3 start=frame*mount*seated;
 vec3 aim=tip-start;
 float u=UV.x;
 float a=UV.y*TAU;
 float rise=unit(length(aim)/(.77*scale));
 vec3 hook=(up*(.031+.059*joint.x)-forward*.143-(right*s)*.117)*rise;
 vec3 p=mix(start,tip,u)+sin(PI*u)*hook;
 vec3 axis=normalize(aim+PI*cos(PI*u)*hook);
 vec3 wide=normalize(cross(axis,forward)+.0001*up);
 vec3 n=cross(axis,wide);
 float swell=smoothstep(.0,.28,u)*(1.-smoothstep(.57,.913,u));
 float bearing=exp(-abs(u-.853)*32.)+exp(-abs(u-.114)*23.);
 float width=(.029+.059*swell+.013*bearing)*(.76+.47*joint.x);
 float power=smoothstep(.019,.657,f.y*seated);
 vec3 around=wide*cos(a)+n*sin(a)*.371;
 p+=around*(scale*width*power);
 VERTEX=MODEL_MATRIX[3].xyz+p;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 tint=COLOR.rgb;
 state=vec3(bearing,f.y,dot(around,normalize(vec3(.61,.842,.391))));
}
void fragment(){
 float x=UV.x;
 float v=UV.y;
 float bridle=.5+.5*cos(TAU*3.*v+1.61*x);
 float highlight=pow(unit(.5+.5*state.z),8.41);
 float edge=abs(dot(normalize(cross(dFdx(VERTEX),dFdy(VERTEX))),VIEW));
 float enamel=smoothstep(.49,.913,bridle)*(1.-state.x);
 vec3 gold=mix(vec3(.046,.012,.004),vec3(.236,.081,.026),unit(.53+.493*state.z));
 vec3 blue=vec3(.004,.031,.082)+vec3(.014,.17,.331)*highlight;
 vec3 light=mix(gold,blue,.673+.326*enamel)*(.51+.491*edge);
 light+=vec3(.861,.521,.191)*(.117*state.x+.239*highlight+.024*(1.-edge));
 ALBEDO=tint*light*state.y;
}
