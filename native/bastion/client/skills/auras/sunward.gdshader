// Bowed kite shields of amber light. A swept wing and a four-point star are cut into the glass.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,depth_draw_never,shadows_disabled,cull_disabled;
#include "res://skills/auras/amber.gdshaderinc"
varying vec3 tint;
varying vec4 data;
varying vec2 glass;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 state;
 vec2 face_uv;
 VERTEX=amber(f,VERTEX.z,UV,MODEL_MATRIX,face_uv,state);
 glass=face_uv;
 float front=amber_front(state.x,CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz);
 data=vec4(f.w*front,f.y,state.yz);
 tint=COLOR.rgb;
}

float line(float d,float width){
 float pix=max(.0001,fwidth(d));
 return (1.-smoothstep(width,width+pix,abs(d)))*.91+.42*exp(-abs(d)*61.);
}

void fragment(){
 vec2 at=vec2(abs(glass.x),glass.y);
 float x=abs(2.*UV.y-1.);
 float y=UV.x;
 float dist=min(min(1.-y,y),(1.-x)*.45);
 float rim=line(dist-.012,.004)+.83*line(dist-.049,.0027);
 vec3 normal=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 float grazing=pow(unit(1.-abs(dot(normal,VIEW))),3.);
 vec3 half_ray=normalize(VIEW+mat3(VIEW_MATRIX)*normalize(vec3(.29,.66,.48)));
 float ray=abs(dot(half_ray,normal));
 float bevel=1.-smoothstep(.023,.057,dist);
 float lustre=pow(unit(ray),18.)+.173*pow(unit(ray),5.);
 float grain=surf(glass*vec2(3.1,7.7)+data.w*6.2);
 float facets=abs(fract(at.y*12.+at.x*2.45)-.5);
 float gold=smoothstep(.19,.71,grain)*(.46+.56*data.z);
 float inset=max(at.x*.86-abs(at.y-.468)*.57,abs(at.y-.468)*1.89);
 float chips=line(inset-.65,.0016)*smoothstep(.42,.72,grain);
 float fy=at.y-.571;
 float split=at.x+.55*abs(fy);
 float spine=max(at.x*(1.28+4.71*abs(fy)),abs(fy)*1.16+at.x*.42);
 float star=min(spine-.18,split-.11);
 float jewel=1.-smoothstep(.135,.144,at.x+abs(fy)*1.91);
 float cut=line(star,.003)+.56*line(at.x*.36+.42*abs(fy)-.134,.003);
 float long_tip=1.-smoothstep(.146,.148,1.19*at.x+.411*abs(fy));
 float light=max(long_tip,smoothstep(.0,.059,-star));
 float wing=fy-.073-.27*at.x+.13*sin(at.x*3.);
 float feathers=fract(wing*14.3);
 float flare=smoothstep(.064,.32,at.x)*(1.-smoothstep(.47,.671,at.x));
 float plumes=step(-.231,wing)*step(wing,.0)*flare*pow(feathers,1.48);
 float flash=exp(-square(8.*(glass.y+.13*glass.x-.5-.51*sin(data.y*2.73+data.w*5.3))));
 float sun=exp(-length(vec2(at.x*.5,fy))*11.);
 float spike=exp(-abs(fy+.009)*134.)*(1.-smoothstep(.0,.73,x));
 vec3 body=mix(vec3(.106,.029,.008),vec3(.763,.313,.051),.171+.571*grain);
 vec3 bright=vec3(2.47,1.09,.189);
 vec3 hot=vec3(3.89,2.89,1.27);
 float ink=windowed(y,.077)*windowed(UV.y,.16);
 float pattern=ink*(cut*.56+plumes*1.561+light*.7+chips*.43);
 float diamond=1.-smoothstep(.117,.213,abs(fy)*1.533+at.x*.673);
 float glint=.5+.5*sin(4.19*data.y+glass.x*18.3-data.w+fy*34.1);
 float facet=mix(.621,1.34,step(.0,fy)*.5+step(.0,glass.x)*.5);
 float reflectivity=.167+.59*lustre+.09*flash+.49*grazing;
 vec3 face=body*(reflectivity+.041*facets+.18*sun);
 vec3 metal=vec3(1.76,.851,.21)*(.133+gold*.47+.67*lustre)*bevel;
 vec3 frame=bright*(.27+.427*gold)*(rim+pattern)+metal;
 vec3 heart=hot*(.551*jewel*glint+.71*spike+.187*sun+flash*(rim*.671+.067));
 heart+=diamond*vec3(1.331,.469,.034)*(.271+glint+facet*.31);
 face+=vec3(.153,.216,.391)*grazing*grain;
 ALBEDO=tint*(face+frame+heart)*data.x;
 ALPHA=unit(.159+.18*grain+.164*rim+.24*pattern+.51*bevel+.421*diamond)*data.x;
}
