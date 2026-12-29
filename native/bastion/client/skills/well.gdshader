// Trace the tilted disc through bent camera rays. Both faces of the flow wrap around the dark central shadow.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D background:hint_screen_texture,repeat_disable,filter_linear;
varying vec4 fx;
varying vec3 dye;
varying vec3 position;
varying flat vec3 eye;
varying flat vec2 pixel_scale;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float r=length(MODEL_MATRIX[0].xyz);
 vec4 view_centre=MODELVIEW_MATRIX[3];
 vec2 delta=VERTEX.xy*2.62;
 vec4 spot=view_centre+vec4(delta*r,0.,0.);
 mat3 inverse_axis=transpose(mat3(MODELVIEW_MATRIX))/r;
 position=inverse_axis*vec3(delta,0.);
 eye=inverse_axis*(-view_centre.xyz)/r;
 pixel_scale=vec2(PROJECTION_MATRIX[0][0],-PROJECTION_MATRIX[1][1])*.5*r/max(.01,-view_centre.z);
 // The front of the sphere eclipses objects once they cross it. The outer disc keeps its original depth.
 float cap=sqrt(max(.0,.0625-dot(delta,delta)));
 float advance=min(.72,r*cap/max(.01,-view_centre.z));
 vec4 edge=PROJECTION_MATRIX*vec4(spot.xyz*(1.-advance),1.);
 POSITION=PROJECTION_MATRIX*spot;
 POSITION.z=edge.z*POSITION.w/edge.w;
}
vec4 disc(vec3 at,vec3 sight,float time,float edge){
 float r=length(at.xz);
 float flow=time*(1.26+1.07/(r+.19))+log(.1+r)*2.64;
 vec2 radial=at.xz/(r+.001);
 vec2 spin=mat2(vec2(cos(flow),sin(flow)),vec2(-sin(flow),cos(flow)))*radial;
 float n=cloud(spin*3.1+r*vec2(26.,2.37)-time*.9);
 float m=cloud(spin*8.31+r*vec2(71.,14.1)+n*1.63);
 float fine=cloud(spin*21.87+r*vec2(173.4,28.7)-time*2.1+m*1.42);
 float streak=unit(n*.86+m*.53+fine*.28-.26);
 float broken=abs(sin(r*117.4+n*6.7+3.7*m));
 float gap=unit(r-.265);
 float front=smoothstep(.231,.308,r);
 float trail=1.-smoothstep(.42,.94,r+.24*(n-.42));
 float intensity=front*trail*streak*(.24+.76*broken)*(1.19+edge*.64);
 float speed=dot(vec2(-radial.y,radial.x),sight.xz);
 float hot=pow(unit(1.-gap*1.74),4.);
 vec3 blue=vec3(.153,1.19,2.86);
 vec3 violet=vec3(1.413,.18,2.74);
 vec3 hue=mix(blue,violet,smoothstep(-.93,.92,speed));
 vec3 colour=hue*(.23+1.79*streak)*(.23+1.26*hot)+vec3(2.47,2.17,3.62)*hot*streak;
 colour*=.86+.42*speed+.29*fine;
 return vec4(colour*intensity,intensity);
}
void fragment(){
 vec3 ray=normalize(position-eye);
 vec3 closest=eye-dot(eye,ray)*ray;
 float d=length(closest);
 float time=fx.y+fx.z*.713;
 float size=.234+.018*fx.x;
 float edge=d-size;
 vec3 radial=closest/max(d,.0001);
 float alpha=1.-smoothstep(.82,1.19,d);
 vec2 delta=(UV-.5)*vec2(2.62,-2.62);
 vec2 inward=normalize(delta+vec2(.00001))*pixel_scale;
 vec2 bent_uv=SCREEN_UV-inward*min(.52,.078/(.012+d*d))*alpha;
 vec3 base=texture(background,clamp(bent_uv,vec2(.001),vec2(.999))).rgb;
 float o=unit(.29/(d+.0001));
 vec3 bent=normalize(ray-radial*(2.2*o*o+.018));
 float plane=-closest.y/(abs(ray.y)<.003?.003:ray.y);
 vec3 primary=closest+ray*plane;
 float hit=1.-smoothstep(.003,.143,plane);
 vec4 first=disc(primary,ray,time,1.)*hit;
 float back=-closest.y/(abs(bent.y)<.003?.003:bent.y);
 vec3 second=closest+bent*back;
 vec4 far_side=disc(second,bent,time,.38)*smoothstep(-.013,.021,back);
 float rim=smoothstep(-.003,.011,edge);
 float bank=unit(abs(radial.y)*1.43);
 float lens=exp(-abs(edge-.027-.044*bank)*91.);
 vec3 ghost=normalize(radial-ray*.34);
 vec4 image=disc(vec3(ghost.x,.0,ghost.y+.48*ghost.z)*(.29+abs(edge)*2.71),ray,time,.4);
 float haze=field(closest*3.5+radial*1.7-time*.36);
 float arcs=surf(vec2(radial.y*3.+radial.z+time*.23,edge*73.+haze*2.46));
 vec3 colour=base*(.52+.37*smoothstep(.29,.81,d));
 colour+=dye*vec3(.144,.064,.412)*o*o*(.42+haze*1.21);
 colour=colour*rim+vec3(.003,.001,.009);
 colour+=dye*(far_side.rgb*.59+image.rgb*lens*.33)*rim;
 colour+=dye*first.rgb*smoothstep(.223,.288,d)*.91;
 float spark=exp(-abs(edge)*463.);
 float wave=exp(-abs(edge-.006)*82.)*(.13+haze*.76);
 vec3 ring=mix(vec3(.13,.54,2.69),vec3(1.69,.24,2.4),unit(.41+radial.z*.72));
 colour+=dye*(ring*wave*.93+vec3(.76,1.1,2.46)*spark);
 ALBEDO=colour*(.806+.194*arcs);
 ALPHA=alpha*fx.w;
}
