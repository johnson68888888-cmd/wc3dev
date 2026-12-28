// All particles are evaluated at a fixed simulation time, including reverse review and half speed.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
uniform float age;
uniform float radius;
uniform float energy;
uniform vec3 hue;
uniform bool rise;
varying float fade;
varying float heat;
float rand1(float x){return fract(sin(x*77.267)*1235.58);}
void vertex(){
 float id=float(INSTANCE_ID)+1.;
 float a=rand1(id)*6.283185;
 float late=rand1(id+18.)*(rise?.9:.21);
 float life=.33+rand1(id+27.)*(rise?.98:.96);
 float t=clamp((age-late)/life,0.,1.);
 float vel=.22+rand1(id+78.)*.78;
 float d=radius*vel*(rise?(.18+.62*(1.-t)):(.075+t));
 a+=rise?t*1.2:0.;
 vec3 base=vec3(cos(a)*d,rise?(t*radius*.97):(.1+4.*t*(1.-t)*radius*rand1(id+17.)*.87),sin(a)*d);
 vec3 center=(MODELVIEW_MATRIX*vec4(base,1.)).xyz;
 float size=.012+.04*pow(rand1(id+111.),2.);
 vec2 dir=normalize(vec2(cos(a),rise?1.:(.68-2.*t)*2.2)+vec2(.01));
 vec2 uv=VERTEX.xy;
 vec2 v=vec2(dir.y,-dir.x)*uv.x*size*1.8+dir*uv.y*size*(3.+rand1(id+2.)*8.);
 POSITION=PROJECTION_MATRIX*vec4(center+vec3(v,0.),1.);
 fade=smoothstep(0.,.08,t)*smoothstep(1.,.54,t);
 heat=rand1(id+70.);
}
void fragment(){
 vec2 p=UV*2.-1.;
 // Most sparks are cooling. Only a few stay white-hot.
 ALBEDO=(hue*mix(1.1,3.8,heat*heat)+vec3(1.1,.75,.35)*pow(heat,9.))*energy;
 ALPHA=fade*max(0.,1.-dot(p,p));
}
