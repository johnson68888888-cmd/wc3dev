// HDR fracture lines over imported obsidian, blood crystal, bone and rock.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform vec3 dye;
uniform float glaze;
uniform float rooted=0.;
varying vec4 glow;
varying vec3 local;
void vertex(){ glow=INSTANCE_CUSTOM; local=VERTEX; }
void fragment(){
 vec3 c=texture(albedo_tex,UV).rgb;
 vec3 n=normalize(NORMAL);
 float rim=pow(max(0.,1.-abs(dot(n,VIEW))),2.5);
 float vein=abs(sin(local.y*18.+local.x*13.+sin(24.*local.z+local.y*7.)+cos(local.y*47.-local.x*9.)*.26));
 float crack=1.-smoothstep(0.,.13,vein);
 ALBEDO=(c+.075)*dye;
 METALLIC=glaze*.45;
 ROUGHNESS=mix(.85,.25,glaze);
 // Light escapes through the cracks and thin edges. The body stays dark enough to show its own facets.
 // A rooted crystal is lit from the ground it broke through.
 float rise=mix(1.,.12+2.6*pow(clamp(.5-local.y,0.,1.),2.2),rooted);
 EMISSION=glow.rgb*glow.a*rise*(.02+rim*.4+crack*.42*(.4+.6*rim)+c.r*.07+glaze*.02);
}
