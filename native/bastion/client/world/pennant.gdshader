// City colors belong only to cloth. Flagpoles and stitched edges stay neutral.
shader_type spatial;
render_mode cull_disabled, unshaded;
uniform vec2 rewind;
varying flat vec3 silk;
varying flat float pennant;
varying float fold;
void vertex(){
    uint color=uint(INSTANCE_CUSTOM.x);
    silk=pow(vec3(float(color>>16u),float((color>>8u)&255u),float(color&255u))/255.,vec3(2.3));
    pennant=INSTANCE_CUSTOM.w;
    vec3 center=MODEL_MATRIX[3].xyz;
    float clock=rewind.y*5.4+dot(center.xz,vec2(.43,.76));
    fold=sin(clock-UV.x*7.);
    if(pennant>.5){
        vec3 right=normalize(vec3(INV_VIEW_MATRIX[0].x,0.,INV_VIEW_MATRIX[0].z));
        float w=length(MODEL_MATRIX[0].xyz);
        float y=1.45-UV.y*1.95-.055*UV.x*UV.x+.04*fold*UV.x;
        vec3 p=center+w*(right*(UV.x-.065)+vec3(0.,y,0.)+INV_VIEW_MATRIX[2].xyz*.11*UV.x*fold);
        POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
    }else{
        float x=UV.x-.5;
        float tail=UV.y;
        float wave=sin(18.*x+tail*.75);
        float edge=1.-4.*x*x;
        float z=-.36-tail*(.52+.088*fold)-.14*edge+.083*wave;
        float drop=.045-tail*1.32-.56*x*x+.093*fold*tail;
        vec3 scarf=vec3(x*(.89+tail*.48)+tail*tail*.075*fold,drop,z);
        vec3 p=(MODEL_MATRIX*vec4(scarf,1.)).xyz;
        p.xz+=INSTANCE_CUSTOM.yz*rewind.x;
        POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
    }
}
void fragment(){
    vec2 q=UV;
    float seam;
    if(pennant>.5){
        bool pole=abs(q.x-.065)<.024;
        float cusp=.99-max(0.,.19-abs(q.y-.215)*1.23);
        bool cloth=q.x>.065&&q.x<cusp&&q.y>.034&&q.y<.401;
        if(!pole&&!cloth)discard;
        seam=min(min(q.y-.034,.401-q.y),.45*(cusp-q.x));
        if(pole)ALBEDO=vec3(.54,.32,.1);
        else ALBEDO=seam<.014 ? vec3(.87,.69,.35) : silk*(.7+.19*fold);
        if(abs(q.x-.32)*.58+abs(q.y-.218)<.083 && abs(q.x-.32)*.58+abs(q.y-.218)>.05)ALBEDO=vec3(.95,.71,.31);
    }else{
        float notch=.99-.22*max(0.,1.-abs(q.x-.5)*2.);
        if(q.y>notch)discard;
        seam=min(min(q.x,1.-q.x),notch-q.y);
        float drape=.64+.22*cos(18.*(q.x-.45)+q.y*.75)+.1*fold;
        ALBEDO=seam<.057?vec3(.53,.32,.085):silk*drape;
        if(seam>.057 && seam<.102)ALBEDO*=.32;
    }
}
