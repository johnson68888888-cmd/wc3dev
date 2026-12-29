// Sample a vertex from the pose atlas without filtering between rows.
#include "res://deeds/octahedral.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
vec4 frame(int i,int slot){return texelFetch(poses,ivec2(i%width,i/width+slot*rows),0);}
