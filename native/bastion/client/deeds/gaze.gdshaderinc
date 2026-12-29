// A clear body cut by its seed: where a pixel lies in it, and which way it is looked into. GAZE closes a vertex().
varying vec3 own;
varying vec3 look;
varying flat mat3 turn;
#define GAZE vec3 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz)); \
 turn=mat3(MODEL_MATRIX[0].xyz/size.x/size.x, \
  MODEL_MATRIX[1].xyz/size.y/size.y, \
  MODEL_MATRIX[2].xyz/size.z/size.z); \
 look=transpose(mat3(MODEL_MATRIX[0].xyz/size.x, \
  MODEL_MATRIX[1].xyz/size.y, \
  MODEL_MATRIX[2].xyz/size.z)) \
  *((MODEL_MATRIX*vec4(VERTEX,1.)).xyz-CAMERA_POSITION_WORLD)
