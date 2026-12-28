// A sheet that lies on the land, and the map of what both wild lords did to it: heat and char of the one, blood and
// churned earth of the other. One texel is one spot of their memory, and the map repeats.
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform sampler2D marks:filter_linear,repeat_enable;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
varying flat vec4 dye;
varying flat vec2 size;
varying flat vec2 mid;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[2].xyz));
 pos=VERTEX.xz*size;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 mid=MODEL_MATRIX[3].xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.036-MODEL_MATRIX[3].y;
 NORMAL=vec3(0.,1.,0.);
}
vec4 soil_mark(vec2 p){
 vec2 bend=vec2(surf(p*.9),surf(p.yx*.9+5.))-.5;
 return textureLod(marks,((p+bend*1.7)/1.35+.5)/64.,0.);
}
