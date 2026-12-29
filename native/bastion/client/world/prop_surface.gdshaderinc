// Smooth areas of the metal mask uncover fittings and blade edges. Keep the fibres and mineral grains matte.
uniform vec4 finish;
uniform bool foliage;
vec3 surface_response(vec2 rm,float occlusion,float wet) {
 float bare=smoothstep(.23,.81,rm.y)*finish.z;
 float polished=mix(max(rm.x,.33),.42,.19);
 float dry=mix(max(rm.x,finish.x),polished,bare);
 float rough=clamp(dry-.085*wet+.064*(1.-occlusion),.27,.98);
 float reflection=mix(finish.y,.44,bare)+.062*wet;
 return vec3(rough,reflection,bare);
}
// Scatter a little sky into the shaded backs of leaves. Leave the bark and the earth below them alone.
float chlorophyll(vec3 ink) {
 return smoothstep(.0,.14,(ink.g-max(ink.r,ink.b))/max(.012,ink.g));
}
vec3 leaf_colour(vec3 ink,float sky) {
 float mask=chlorophyll(ink);
 vec3 pale=mix(ink,vec3(dot(ink,vec3(.28,.61,.11))),.21)*vec3(.98,1.02,1.);
 return mix(ink,pale*mix(vec3(.79,.93,.88),vec3(1.08,1.07,.93),sky),mask);
}
