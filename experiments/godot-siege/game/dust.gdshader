// Earth smoke. A puff faces the camera and carries a round normal, so the sun, its shadows and spell lights model it.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled,specular_disabled,diffuse_lambert_wrap;
uniform float clock;
varying vec4 tone;
varying float seed;
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
 a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);
 vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void vertex(){
 tone=INSTANCE_CUSTOM;
 seed=float(INSTANCE_ID)*7.31;
 vec3 c=(MODELVIEW_MATRIX*vec4(0.,0.,0.,1.)).xyz;
 vec2 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz));
 POSITION=PROJECTION_MATRIX*vec4(c+vec3(VERTEX.xy*size,0.),1.);
 VERTEX=c;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float n=noise(p*2.1+seed+vec2(0.,clock*.35))*.62+noise(p*5.3-seed)*.27+noise(p*11.+seed)*.11;
 float r=length(p);
 float body=smoothstep(.98,.2,r+(n-.5)*1.05);
 vec2 swell=vec2(noise(p*2.6+seed+3.)-.5,noise(p*2.6-seed+9.)-.5)*1.3;
 vec2 q=vec2(p.x,-p.y)*.8+swell;
 NORMAL=normalize(vec3(q,sqrt(max(.08,1.-dot(q,q)))));
 ALBEDO=tone.rgb*(.55+.8*n);
 ALPHA=clamp(tone.a*body,0.,1.);
}
