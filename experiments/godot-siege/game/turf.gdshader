// A lifted piece of the battlefield: grass on top, layered soil down the sides and a torn underside.
shader_type spatial;
uniform sampler2D grass : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D dirt : filter_linear_mipmap_anisotropic,repeat_enable;
varying vec3 p;
varying vec4 glow;
float wave(vec3 q){return sin(q.x*2.1+q.z*1.3)*cos(q.z*1.9-q.y*2.7)+.5*sin(q.x*5.3-q.z*4.1+q.y*3.);}
void vertex(){
 glow=INSTANCE_CUSTOM;
 p=VERTEX;
 float depth=clamp(-p.y/2.3,0.,1.);
 vec2 dir=normalize(p.xz+vec2(.001));
 VERTEX.xz-=dir*(depth*depth*1.15+depth*.34*wave(p*1.7));
 VERTEX.y-=step(.96,depth)*(.42*wave(p.zxy*1.3)+.3)+(1.-step(.02,depth))*.04*wave(p*2.);
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 if(dot(n,VIEW)<0.)n=-n;
 NORMAL=normalize(mix(NORMAL*(dot(NORMAL,VIEW)<0.?-1.:1.),n,.3));
 float depth=clamp(-p.y/2.3,0.,1.);
 float side=step(.012,depth);
 vec2 uv=mix(p.xz*.31,vec2((p.x+p.z)*.37,p.y*.52),side);
 vec4 a=texture(dirt,uv);
 vec4 b=texture(grass,p.xz*.31);
 vec3 soil=a.rgb*a.rgb*mix(vec3(.55,.5,.46),vec3(.34,.31,.29),smoothstep(.1,.8,depth+.12*wave(p*2.6)));
 float layer=smoothstep(.35,.5,abs(fract(depth*3.1+.09*wave(p))-.5));
 soil*=.72+.5*layer;
 vec3 sod=mix(vec3(.047,.055,.027),vec3(.058,.076,.032),.5)*(.42+b.g*b.g*4.9);
 ALBEDO=mix(sod,soil,smoothstep(.02,.09,depth+.02*wave(p*4.)));
 ROUGHNESS=.94;
 SPECULAR=.12;
 // Pit light only catches the raw underside.
 EMISSION=glow.rgb*glow.a*smoothstep(.55,1.,depth)*smoothstep(.3,-.6,wave(p*1.9))*.1;
}
