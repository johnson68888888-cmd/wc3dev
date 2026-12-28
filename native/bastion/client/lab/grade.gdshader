// A brief two-exposure impact, driven by the cast clock. Low flash mode bypasses both exposures and shake.
shader_type canvas_item;
render_mode unshaded;
uniform sampler2D scene:hint_screen_texture,filter_linear,repeat_disable;
uniform vec2 centre;
uniform float pulse;
uniform float ink;
uniform float age;
uniform float shoulder;
uniform float dimming;
uniform vec3 toe;
float density(vec2 p){return dot(texture(scene,p).rgb,vec3(.28,.601,.119));}
vec3 imprint(vec3 colour,vec2 uv,vec2 ray,vec2 pixel){
 vec2 n=ray*vec2(1.64,1.);
 float d=length(n);
 float angle=atan(n.y,n.x+.00001);
 float grit=fract(52.982*fract(dot(pixel,vec2(.06711056,.00583715))));
 float index=floor(age*60.+.01);
 float thread=fract(sin(floor(angle*396.+.5)+index)*559.45);
 float flare=fract(sin(floor(angle*117.-.42+index*.21))*974.31);
 float frame=smoothstep(.11,.87,d);
 float burst=frame*smoothstep(.74,.993,thread)*(.34+.84*flare);
 burst*=1.03+.47*sin(index*1.11+5.06+2.76*d);
 float luma=dot(colour,vec3(.28,.601,.119));
 vec2 off=vec2(.0016,.0029);
 float nd=length(vec2(density(uv+off)-density(uv-off),density(uv-off.yx)-density(uv+off.yx)));
 float line=smoothstep(.055,.39,nd);
 float hot=smoothstep(.39,.84,luma+.18*(grit-.5));
 float v=clamp(hot+.61*line+.57*burst,.0,1.);
 float falloff=smoothstep(.12,.81,d);
 vec3 paper=vec3(1.,.996,.99)*(1.019-.057*falloff+.012*(grit-.5));
 vec3 negative=mix(paper,vec3(.082,.043,.071),v);
 float shoulder_line=smoothstep(.83,.996,luma);
 float etched=max(line*.827,hot*(.516+.484*shoulder_line));
 float chalk=mix(v-.139*burst,clamp(etched+.421*burst,.0,1.),.72);
 vec3 charcoal=vec3(.021,.024,.033)+.81*(1.-abs(ink))+vec3(.955,.955,.985)*chalk;
 return mix(colour,ink<0.?charcoal:negative,clamp(abs(ink),.0,1.));
}
void fragment(){
 vec2 uv=SCREEN_UV;
 vec2 radial=uv-centre;
 float r=length(radial);
 float band=pulse*.023*smoothstep(.02,.58,r);
 vec3 col=texture(scene,uv).rgb;
 if(pulse>.002){
  col*=.52;
  for(int j=1;j<=4;j++)col+=.12*texture(scene,uv-radial*band*float(j)).rgb;
 }
 col*=1.-.35*smoothstep(.29,.82,length(uv-.5));
 col+=toe*pow(clamp(1.-dot(col,vec3(.26,.61,.13)),0.,1.),3.);
 float luma=dot(col,vec3(.26,.61,.13));
 col*=1.-shoulder*smoothstep(.43,1.,luma)-dimming*(1.-smoothstep(.12,1.,luma));
 if(abs(ink)>.001)col=imprint(col,uv,radial,FRAGCOORD.xy);
 COLOR=vec4(col,1.);
}
