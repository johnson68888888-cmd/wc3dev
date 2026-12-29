// Pulse a column of light above dropped loot.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never;
uniform float seconds;
uniform float pulse;
uniform float alpha;
uniform float intensity;
varying vec4 tag;
void vertex() {
 tag=INSTANCE_CUSTOM;
 VERTEX.y+=.5;
}
void fragment() {
 float h=1.-UV.y;
 float x=abs(2.*UV.x-1.);
 float phase=seconds*pulse+tag.a;
 float flute=sin(UV.x*39.+h*4.+phase*.2)*.16+.84;
 float fall=pow(clamp(1.-h,0.,1.),1.49);
 float reach=1.-smoothstep(.0,.94,x);
 float core=pow(reach,7.);
 float glint=pow(max(0.,cos(phase*1.5-h*29.)),23.)*core;
 vec3 bright=tag.rgb*(1.3+core*1.35)+vec3(.21)*glint;
 ALBEDO=bright;
 ALPHA=alpha*(reach*flute+core+glint)*(1.+sin(phase)*intensity)*fall;
}
