// Sample the tiled fibre pattern with implicit or explicit mip selection.
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
float cloud(vec2 p){return texture(fibre,p*.0625).r;}
float fibre_at(vec2 p,float lod){return textureLod(fibre,p*.0625,lod).r;}
