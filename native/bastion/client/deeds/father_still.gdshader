// The vault of the last bell. Inside it time stands still: the ground goes dark, bodies turn to silver and only brass
// keeps its colour; on the toll the picture breaks into slices. Resolved against depth. Raw row: foot of its middle,
// radius, seconds since time stopped, how much is felt, how far it is split.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,depth_test_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_linear;
uniform sampler2D behind:hint_depth_texture,repeat_disable,filter_nearest;
const float LOCK=.7;
const vec3 AMBER=vec3(1.91,.81,.22),SILK=vec3(1.67,1.5,1.16);
varying flat vec4 field;
varying flat vec3 own;
void vertex(){
 field=vec4(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 own=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 POSITION=vec4(VERTEX.xy*2.,1.,1.);
}
vec3 still(vec3 c,float r,float height,float pulse){
 float raised=smoothstep(.065,.69,height),edge=raised*.21+.024;
 float shown=smoothstep(-.024,0.,own.x)*ebb(.12,0.,own.x-LOCK);
 float mask=ebb(edge,-edge,r-1.)*shown;
 float lum=dot(c,vec3(.213,.715,.072));
 float gold=smoothstep(.084,.53,c.r-c.b*1.07)*smoothstep(.06,.51,lum);
 vec3 low=vec3(.23,.191,.26)*lum+vec3(.005,.003,.01);
 vec3 silver=vec3(.62,.71,.84)*lum*1.18+smoothstep(.046,.38,lum)*vec3(.62,.56,.49)+c*.15;
 vec3 after=SILK*exp(-4.*lum)*(raised*1.2+.42);
 vec3 dye=mix(mix(mix(low,silver,raised),after,pulse*.6),c*1.08,gold);
 float lip=abs(r-.996);
 float light=(exp(-148.*lip)*1.3+exp(-19.*lip)*.23)*(1.-raised);
 return mix(c,dye,mask)+AMBER*light*own.y;
}
vec3 cracks(float a,float y,float d){
 float phase=sin(a*3.)*.16,h=y+phase;
 float bends=abs(fract(h*3.1)-.5)*.37+abs(fract(h*7.7)-.5)*.12;
 float line=a*1.27324+phase+y*.53+bends;
 float main=abs(fract(line)-.5),fork=abs(fract(line+h*1.6)-.5);
 float light=exp(-118.*main)+exp(-27.*main)*.17+exp(-139.*fork)*ebb(.39,.13,main);
 float torn=(own.x-LOCK+.23)*4.6;
 float trace=smoothstep(-.08,.12,(own.x+.05)*6.9-h);
 float flare=smoothstep(.06,.67,d)*.65+.17+smoothstep(-.1,.21,torn-h);
 return mix(SILK,vec3(3.1,.38,.072),smoothstep(0.,1.,torn))*light*trace*flare*ebb(1.02,.81,y);
}
vec3 vault(vec3 p,vec3 ray,vec3 foot,float along,float d,float pulse){
 vec3 hit=foot-ray*sqrt(max(1.-d*d,0.));
 float seen_=smoothstep(-.04,.035,dot(p-hit,ray))*smoothstep(-.08,.07,hit.y)*smoothstep(0.,.24,along)*own.y;
 float a=atan(hit.z,hit.x),tear=clamp((own.x-LOCK)*5.4,0.,1.);
 float facet=a*1.90986+tear*.47+hit.y*1.48+sin(a*5.)*.21,arc=fract(facet);
 float cut=exp(-58.*abs(fract(facet*3.-hit.y*8.2)-.5))*.27+exp(-39.*arc);
 float glaze=smoothstep(.54,1.,d)*ebb(1.026,1.,d),rim=abs(d-1.);
 float leaf=glaze*(cut*1.16+arc*.19)+exp(-191.*rim)*1.65+exp(-29.*rim)*.43;
 float brilliance=arc*.58+sin(a*7.+hit.y*6.)*.23+.24;
 vec3 glass=mix(AMBER,SILK,arc)*leaf*brilliance;
 glass+=cracks(a,hit.y,d)*(glaze*.62+.72)*ebb(1.,.96,d);
 return glass*seen_*(pulse*2.+.82)*smoothstep(0.,.25,arc-tear);
}
vec3 split(vec3 c,vec2 uv,vec3 p,float r){
 float sector=atan(p.z,p.x)*2.546479+r*.121+.47,id=floor(sector),side=sin(id*78.13);
 vec2 off=vec2(side,cos(id*125.45))*own.z*.024;
 vec3 echo=textureLod(seen,clamp(uv+off,.001,.999),0.).rgb;
 echo.r=textureLod(seen,clamp(uv+off*1.21,.001,.999),0.).r;
 float seam=exp((abs(fract(sector)-.5)-.5)*(r+.08)*78.);
 float k=smoothstep(.07,.29,r)*own.z*ebb(1.,.87,r);
 return mix(c,echo*(side*.65+1.23),k*.9)+SILK*seam*exp(-1.3*r)*k*3.;
}
void fragment(){
 if(own.y<.001)discard;
 vec4 q=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,texture(behind,SCREEN_UV).r,1.);
 vec3 spot=(INV_VIEW_MATRIX*vec4(q.xyz/q.w,1.)).xyz;
 vec3 p=(spot-field.xyz)/field.w,eye=(INV_VIEW_MATRIX[3].xyz-field.xyz)/field.w;
 vec3 ray=normalize(p-eye);
 float along=-dot(ray,eye),r=length(p.xz);
 vec3 foot=eye+ray*along;
 float d=length(foot);
 if(d>1.3&&r>1.3)discard;
 float pulse=exp(-24.*abs(own.x));
 vec3 c=still(textureLod(seen,SCREEN_UV,0.).rgb,r,spot.y-field.y,pulse);
 if(d<1.16&&along>0.)c+=vault(p,ray,foot,along,d,pulse);
 if(own.z>.001&&r<1.)c=split(c,SCREEN_UV,p,r);
 ALBEDO=c;
 ALPHA=1.;
}
