// Old bark is corky at the foot. Fresh splinters show amber tips and luminous green capillaries.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 tint;
varying vec3 local;
varying vec4 f;
void vertex(){
 f=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 local=VERTEX;
 float spring=pow(max(.0,VERTEX.y),2.);
 VERTEX.z-=spring*(1.-f.x)*.42;
 VERTEX.x+=sin(7.74*VERTEX.y+f.y*2.61+f.z*41.)*spring*.042;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 vec2 p=(local.xz+local.y*.14)*vec2(19.,11.);
 float n=surf(p+f.z*11.);
 float cut=cloud(p*3.14+n);
 float glow=smoothstep(.5,.73,n)*smoothstep(.48,.73,cut);
 float fresh=smoothstep(.57,.99,local.y);
 float b=dot(ink,vec3(.55,.31,.14));
 float grain=unit(.981*b+.36*n-.18+.21*cut);
 float rim=pow(1.-unit(abs(dot(NORMAL,VIEW))),3.);
 float band=exp(-8.6*abs(local.y-.27-.61*f.w+.19*(n-.5)));
 float vein=pow(unit(1.-abs(n+.21*cut-.536)*16.),4.)*smoothstep(.22,.59,b+n*.56);
 vec3 gold=vec3(1.39,.391,.037);
 vec3 sap=vec3(.036,1.319,.482);
 vec3 bark=mix(vec3(.034,.009,.008),vec3(.137,.054,.021),grain);
 bark=mix(bark,vec3(.039,.121,.03),smoothstep(.51,.74,n));
 ALBEDO=bark*(.33+1.31*grain)*(ink+.47);
 float chip=pow(grain,3.)*(.56+.47*fresh)*smoothstep(.477,.83,n);
 EMISSION=tint*(sap*(vein*(band+.184)+glow*.39+rim*.029)+gold*(rim*.063+chip*2.16));
 ROUGHNESS=.69-.43*glow;
}
