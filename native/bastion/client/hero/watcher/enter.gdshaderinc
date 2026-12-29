// Watcher effect instance attributes in the vertex stage.
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 extent=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 eye=(inverse(MODEL_MATRIX)*vec4(CAMERA_POSITION_WORLD,1.)).xyz;
 ahead=normalize(MODEL_MATRIX[2].xyz);
 spot=VERTEX;
 far=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-CAMERA_POSITION_WORLD;
}
