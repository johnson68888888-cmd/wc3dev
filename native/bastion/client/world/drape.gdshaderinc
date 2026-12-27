// Anything laid on the ground follows it: the same height field the bodies stand on.
uniform sampler2D height_map : filter_linear,repeat_disable;
uniform float span = 192.;
float elevation(vec2 p){return textureLod(height_map,p/(span+1.)+.5,0.).r;}
// Metres one pixel covers at this distance from the eye.
float pixel_at(float far,float scale,float rows){return 2.*far/(scale*rows);}
