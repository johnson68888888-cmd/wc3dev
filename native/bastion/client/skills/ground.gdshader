// A blackened contact patch and a rippled, short-lived front that follows the sampled terrain.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform sampler2D stone:hint_screen_texture,filter_linear,repeat_disable;
varying vec2 at;
varying vec4 fx;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 VERTEX.xz*=1.61;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.025-MODEL_MATRIX[3].y;
}
void fragment(){
 vec2 pos=(UV*2.-1.)*1.61;
 float n=surf(at*1.84);
 float d=length(pos)+.27*(n-.5);
 float t=fx.y;
 float stone_noise=cloud(at*19.31);
 float m=field(vec3(at*2.74,fx.y*2.3));
 vec2 drift=normalize(pos+vec2(.0003,.0));
 float shock=1.61*(1.-exp(-t*4.27));
 float band=d-shock;
 float wave=(1.-smoothstep(.0,.127,abs(band)))*(1.-smoothstep(.24,.73,t));
 float stain=smoothstep(.012,.117,shock-d)*(1.-smoothstep(.49,1.09,d));
 float alive=1.-smoothstep(.43,1.,fx.w);
 float rays=cloud(pos*3.67+drift*8.3);
 vec3 dim=texture(stone,SCREEN_UV+.014*drift*wave*m).rgb;
 float power=pow(unit(1.-d),2.);
 vec3 colour=dim*(.81-.66*stain);
 colour+=dye*heat(fx.x)*(power*(.16+m*1.94)*alive+.17*wave*(rays+m));
 float coal=unit(1.-d)*smoothstep(.42,.81,m*.61+rays*.41+stone_noise*.27);
 colour+=dye*hot(fx.x)*coal*alive*(.27+.58*stone_noise);
 ALBEDO=colour;
 ALPHA=(fx.x==2.?.48:(fx.x==3.?.52:1.))*unit(stain*.87+wave)*smoothstep(.0,.054,t)*(1.-smoothstep(.69,1.,fx.w));
}
