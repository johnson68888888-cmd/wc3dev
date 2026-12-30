// Iron facets and dark vanes stay legible against the hot strands slipping past the shaft.
shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never,cull_disabled,shadows_disabled;
varying float strength;
void vertex(){
 if(UV.x>.7&&UV.y<.28)VERTEX.xy/=3.;
 strength=INSTANCE_CUSTOM.w;
}
void fragment(){
 float vane=step(.7,UV.x)*(1.-step(.28,UV.y));
 float bevel=step(.89,UV.x);
 float cut=step(.69,UV.y);
 float light=max(.0,dot(normalize(NORMAL),vec3(.31,.79,.41)));
 vec3 wood=vec3(.028,.011,.005);
 vec3 iron=mix(vec3(.012,.016,.022),vec3(.22,.154,.074),light*bevel);
 vec3 feather=mix(vec3(.052,.009,.005),vec3(.144,.029,.013),smoothstep(.16,.22,UV.y));
 ALBEDO=mix(mix(wood,iron,cut),feather,vane);
 ALPHA=strength;
}
