// Height of the terrain under an effect, sampled at full resolution.
uniform sampler2D terrain:filter_linear,repeat_disable;
float terrain_at(vec2 p){return textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r;}
