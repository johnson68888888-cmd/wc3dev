// Keep the reaching hands and head of the ghoul. The hips and legs lose their shape into a curling mist.
shader_type spatial;
render_mode unshaded,cull_back,depth_draw_never,shadows_disabled,blend_premul_alpha;
#include "res://skills/fibre.gdshaderinc"
#include "res://deeds/frames.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
uniform sampler2D embers:source_color,filter_linear_mipmap;
varying vec3 point;
varying vec3 tint;
varying vec3 fog;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 int i=int(f.x);
 int id=VERTEX_ID;
 vec3 p=mix(frame(id,i).xyz,frame(id,i+1).xyz,fract(f.x));
 point=p;
 float fade=1.-smoothstep(.201,.794,p.y);
 float w=fade*fade;
 p.x=p.x*(1.-.618*fade)-w*.31+.093*sin(p.y*4.83+f.y*3.1+f.w)*fade;
 p.z-=w*.81+.16*fade*sin(3.817*p.y+f.y*4.61);
 p.y+=w*.38;
 VERTEX=p;
 tint=COLOR.rgb;
 fog=vec3(f.y,f.z,f.w);
}

void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),1.63);
 float key=abs(dot(n,normalize(vec3(-.33,.71,.62))));
 vec3 paint_at=texture(paint,UV).rgb;
 float skin=dot(paint_at,vec3(.47,.39,.14));
 float swirl=field(point*3.73+vec3(fog.z,-.71*fog.x,-1.22*fog.x));
 float tuff=field(point*vec3(8.316,3.72,9.21)+vec3(2.41*swirl,-1.437*fog.x,fog.z));
 float fill=point.y*.431+swirl*.316+.143*tuff-.131*(1.-fog.y);
 float solid=smoothstep(.337,.577,fill);
 float fade=solid*fog.y*smoothstep(.259,.791,point.y);
 float edge=exp(-abs(fill-.481)*16.);
 float tongue=exp(-abs(tuff+.216*swirl-.591)*19.);
 // The ghoul's eye paint follows its skull in both the full and compact pose atlases.
 vec3 ember=texture(embers,UV,-.83).rgb;
 float head=smoothstep(.914,1.081,point.y)*smoothstep(.284,.44,point.z);
 float fire=smoothstep(.006,.319,ember.g+ember.b);
 vec3 gaze=mix(vec3(.131,.361,1.856),vec3(1.06,2.67,3.79),head)*fire;
 float lit=pow(unit(.073+skin*1.226+.319*rim),1.41);
 vec3 cold=vec3(.029,.011,.099)*(.5+.69*swirl);
 vec3 spirit=mix(vec3(.139,.032,.469),vec3(.721,.427,1.71),unit(1.49*skin+rim*.81));
 vec3 front=spirit*(.216*key+.661*lit+.347*rim+1.044*edge);
 vec3 firelight=vec3(.271,.641,1.631)*(.41*rim*swirl+.387*tongue*edge+.071*tongue);
 ALBEDO=tint*(cold+front+firelight+gaze)*fade;
 ALPHA=fade*(.736+.236*rim);
}
