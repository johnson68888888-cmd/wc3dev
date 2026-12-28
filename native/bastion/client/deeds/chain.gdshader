// Iron links of the chains her cards throw.
shader_type spatial;
varying flat float heat;
void vertex(){heat=INSTANCE_CUSTOM.x;}
void fragment(){
 ALBEDO=vec3(.36,.34,.46);
 ROUGHNESS=.34;
 METALLIC=.65;
 EMISSION=vec3(.62,.3,1.5)*heat;
}
