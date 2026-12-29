// A split ice face holds pale striae, bubbles, a moving caustic and a refracted view under the skin.
shader_type spatial;
render_mode cull_disabled,depth_prepass_alpha,blend_mix;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap,repeat_enable;
uniform sampler2D scene:hint_screen_texture,filter_linear_mipmap;
#include "res://skills/pieces.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec3 pos;
varying vec3 local;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 int j=int(UV2.x+.5);
 int seed=int(abs(f.z)) - 1;
 int i=int(max(.0,-1.-f.w));
 vec4 w=draw_sample(seed+j*43+34);
 vec4 v=draw_sample(seed+j*71+i*53);
 float r=length(MODEL_MATRIX[0].xyz);
 float age=f.x;
 float end=f.y;
 float a=float(j)*2.39996+v.z*.31;
 float angle=f.w<0.?float(j)*2.4+float(i)*.77:a;
 vec3 d=vec3(cos(angle),.0,sin(angle));
 float u=w.w;
 float wide=.47+.29*v.z;
 float rad=.168+.733*sqrt(w.z);
 float h=.064+.54*pow(v.w,2.76)+.112*w.w;
 if(d.z>.32&&d.x<.39)h*=.48;
 float lean=.18+.63*w.w;
 if(f.w<0.){
  age-=.054*v.z;
  h=.783+.731*v.z-.39*d.z;
  lean=.08+.34*v.w;
  wide=.51+.36*v.z;
  u=v.w;
  rad=.21+.137*v.w;
 }else{
  age-=rad*f.w+.097*v.z;
 }
 float rise=smoothstep(.0,.207+.16*u,age);
 float crack=smoothstep(-.48+.167*u,.16,end);
 float split=smoothstep(.016+.12*u,.237+.138*u,end);
 vec3 p=MODEL_MATRIX[3].xyz;
 vec3 up=normalize(d*lean+UP);
 vec3 left=normalize(cross(up,vec3(.0,.0,-1.)));
 mat3 turn=mat3(left,up,cross(left,up))*spin(UP,u*9.41+split*1.72);
 float lift=rise+.113*exp(-square((age-.26)*14.));
 float width=wide*(.31+.69*rise)*(1.-split*.91);
 vec3 shape=vec3(width,1.,width);
 if(rise>.001&&split<.999){
  p+=d*r*rad;
  p.y=bottom(p.xz,f.z<.0);
  p+=r*h*(up*(lift-.554-.87*split)+turn*(VERTEX*shape));
 }
 fx=vec4(crack,age,u,rise);
 dye=COLOR.rgb;
 local=VERTEX;
 pos=p;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 MODELVIEW_NORMAL_MATRIX=mat3(VIEW_MATRIX);
 NORMAL=normalize(turn*(NORMAL/shape));
 VERTEX=p;
}
void fragment(){
 vec2 coords=local.xy+local.zy*.54;
 vec3 face=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 if(face.z<0.)face=-face;
 vec3 n=normalize(mix(face,NORMAL*sign(NORMAL.z),.187));
 float rim=1.-abs(dot(n,VIEW));
 vec2 path=clamp(SCREEN_UV+n.xy*.036,vec2(.002),vec2(.998));
 vec3 thru=textureLod(scene,path,1.5).rgb;
 float tip=smoothstep(-.39,.51,local.y);
 float bed=texture(terrain,pos.xz/float(textureSize(terrain,0).x)+.5).r;
 float foot=smoothstep(-.02,.38,pos.y-bed);
 vec3 skin=texture(paint,UV).rgb;
 float grain=surf(coords*vec2(27.,2.31)+fx.z*19.);
 float line=cloud(coords*vec2(86.,6.4)+grain);
 float layer=surf(coords*vec2(5.,2.1)+fx.z+vec2(line*.056,fx.y*.19));
 float caustic=pow(unit(1.-abs(layer-.56)*6.77),5.);
 float micro=pow(unit(1.-abs(grain-.47)*8.),6.)*smoothstep(.3,.55,line);
 float crack=pow(unit(1.-abs(cloud(coords*4.53+layer*.44)-.46)*21.),3.);
 float inside=.116+grain*.34+tip*.33+rim*.31;
 vec3 ice=mix(vec3(.007,.074,.24),vec3(.21,.81,1.23),inside);
 float glint=pow(unit(dot(n,normalize(vec3(-.5,.47,.73)))),34.);
 vec3 hot=vec3(.6,1.374,1.91)*(micro*.32+caustic*.51+crack*fx.x*2.1+glint*2.8+pow(rim,4.)*.64);
 ALBEDO=(ice*.24+skin*.116)*dye;
 EMISSION=(thru*.197+ice*(.113+fx.x*.191+tip*.203)+hot+vec3(.103,.21,.409)*(1.-foot))*dye;
 NORMAL=n;
 ROUGHNESS=.158;
 METALLIC=.24;
 ALPHA=unit(.91+.21*rim+.11*tip)*smoothstep(.02,.43,fx.w);
}
