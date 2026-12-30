// The spring's painted pool ripples out from where the jet lands. Stone and statue keep their own finish.
shader_type spatial;
#include "res://hero/grain.gdshaderinc"
#include "res://relief.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bumps:hint_normal,filter_linear_mipmap_anisotropic;
uniform sampler2D finish:filter_linear_mipmap_anisotropic;
uniform float clock;
const vec2 MID=vec2(.035,.17);
const float LEVEL=1.083;
const float LIP=2.71;
varying vec3 p;
void vertex(){p=VERTEX;}
void fragment(){
 vec3 base=texture(paint,UV).rgb;
 vec3 orm=texture(finish,UV).rgb;
 vec2 q=p.xz-MID;
 float r=length(q);
 float pool=(1.-smoothstep(.023,.051,abs(p.y-LEVEL)))*(1.-smoothstep(1.26,1.34,r))*smoothstep(.018,.105,base.g-base.r);
 float ripple=(sin(q.x*32.+q.y*17.+clock*2.4)+sin(q.y*41.-q.x*13.-clock*3.2))*.26;
 float phase=r*TAU/.245-clock*TAU*1.46+ripple;
 float fade=1./(1.+r*1.95);
 float wave=sin(phase)*fade;
 float drop=clamp((LIP-p.y)/(LIP-LEVEL),0.,1.);
 float jet_shape=(1.-smoothstep(.085,.122,abs(q.x)))*(1.-smoothstep(.064,.149,abs(q.y-.068*pow(1.-drop,1.86))));
 float jet=jet_shape*smoothstep(LEVEL+.002,LEVEL+.03,p.y)*(1.-smoothstep(LIP-.018,LIP+.015,p.y));
 float streak=pow(smoothstep(-.75,1.53,sin((sqrt(drop*.33+.0036)-clock)*43.+q.x*81.)+sin(q.x*227.-clock*5.)*.62),2.);
 float foam=1.-smoothstep(.035,.2,r+ripple*.06);
 vec3 liquid=(base*.6+vec3(.009,.102,.14))*(wave*.5+.85);
 float froth=pow(smoothstep(.4,.9,wave+ripple*.5),2.)*.5+foam*.7;
 ALBEDO=mix(base,liquid,pool)+vec3(.5,.62,.64)*(pool*(froth)+jet*streak*.8);
 ROUGHNESS=mix(max(orm.g,mix(.58,.34,orm.b)),.1,max(pool,jet*.7));
 METALLIC=orm.b*.8*(1.-pool);
 vec2 tilt=(texture(bumps,UV).xy*2.-1.)*(1.-pool);
 NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,normalize(NORMAL),tilt,.01);
 vec2 way=q/max(r,.01)*cos(phase)*fade*.115*pool;
 NORMAL=normalize(NORMAL+(VIEW_MATRIX*MODEL_MATRIX*vec4(way.x,0.,way.y,0.)).xyz);
}
