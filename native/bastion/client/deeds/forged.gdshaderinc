// Hammered steel at the shoulders of the bend. Heat dies back towards the barb.
void fragment(){
 float scale=cloud(local.xy*16.+local.z*29.);
 float nick=cloud(local.zy*41.+local.x*33.);
 float crown=smoothstep(.31,.54,abs(local.y));
 float scuff=smoothstep(.41,.74,nick)*(.24+.66*crown);
 vec3 dark=vec3(.027,.024,.022)*(.39+.81*scale);
 ALBEDO=mix(dark,vec3(.32,.294,.257),scuff);
 ROUGHNESS=.66-.39*scuff;
 METALLIC=.68;
 float hot=smoothstep(2./3.,1.,fx.y)*cooling;
 float weld=smoothstep(.55,.71,scale+.21*crown);
 EMISSION=dye*hot*(.036+.34*weld)*(.41+.59*nick);
}
