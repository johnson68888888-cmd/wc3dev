# Changed copies of shaders: figures that march, dyed ones, broad leaves, and whoever passes the rune gate.
extends "res://geometry.gd"
static var variants:={}

static func rewrite(code:String,source:String,replacement:String)->String:
 if not code.contains(source):push_error("Missing shader source: "+source)
 return code.replace(source,replacement)

# One changed copy of a shader for everybody who wants the same change.
static func variant(source:Shader,change:String,edit:Callable)->Shader:
 var tag:=[source,change]
 if not variants.has(tag):
  variants[tag]=Shader.new()
  variants[tag].code=edit.call(source.code)
 return variants[tag]

static func tracked(code:String)->String:return rewrite(code,"VERTEX_ID","int(CUSTOM0.x)")

static func broadleaf(code:String)->String:return "#define BROADLEAF\n"+code

static func dyed(code:String)->String:
 var src:=rewrite(code,"varying float hit;","varying vec3 dye;\nvarying float hit;")
 src=rewrite(src,"void vertex(){","void vertex(){\n dye=textureLod(paint,UV,0.).rgb;")
 return rewrite(src,"texture(paint,UV).rgb","dye")

static func march(code:String)->String:
 # Slots 0..19 are forward strides. A fast stride can reach 64 sixteenths without reversing.
 code=rewrite(code,"if(pace>=64.)","if(pace>=64.&&INSTANCE_CUSTOM.x>=20.)")
 var include:='#include "res://deeds/frames.gdshaderinc"'
 var flag:="uniform bool single=false;"
 code=rewrite(code,flag,"")
 code=rewrite(code,include,flag+"\n"+preload("res://deeds/frames.gdshaderinc").code)
 # A copied portrait material must follow the current sampler even after eviction.
 code=rewrite(code,"uniform int rows;","uniform int rows;\nuniform int portrait_rows;")
 return rewrite(code,"slot*rows","slot*(single?(textureSize(poses,0).y>portrait_rows?portrait_rows:0):rows)")

# The dragon's own material with a plane it is cut off at, and frost burning along the cut.
static func torn(code:String)->String:
 return code.replace("void fragment(){",("uniform vec4 plane=vec4(0.);\nvoid fragment(){\n float" +
  " past=plane.xyz==vec3(0.)?9.:dot((INV_VIEW_MATRIX*vec4(VERTEX,1.)).xyz,plane.xyz" +
  ")-plane.w;\n if(past<0.)discard;")).replace(" EMISSION=p*(single?.12:0.)", \
   " EMISSION=vec3(.3,1.1,1.9)*exp(-past*3.4)+p*(single?.12:0.)")

static func washed(code:String)->String:
 return rewrite(code,"skills/stride.gdshaderinc","hero/blade/wash.gdshaderinc")

# The chain keeps the exact tumble and bounce on release.
static func riveted(code:String)->String:
 return code.get_slice("void fragment()",0)+load("res://deeds/forged.gdshaderinc").code

static func rigid_swings(code:String,gloves:bool)->String:
 var include:='#include "res://deeds/frames.gdshaderinc"'
 var flags:="#define RIGID_SWINGS\n"+("#define GLOVES\n" if gloves else "")
 return rewrite(code,include,flags+include+'\n#include "res://deeds/swings.gdshaderinc"')

# An anisotropic footprint on a far triangle can span several islands of the costume atlas.
static func horizon(code:String)->String:
 return rewrite(code,"filter_linear_mipmap_anisotropic","filter_linear_mipmap")

# The figures of the army share a few rewritten shaders. They go first, being the longest.
static func rewritten()->Array:
 var titan:=variant(preload("res://war/titan.gdshader"),"tracks",tracked)
 var walks:=[ACTOR,variant(ACTOR,"tracks",tracked)].map(func(source):return variant(source,"march",march))
 for gloves in [true,false]:
  var arc:=variant(ACTOR,"gloves" if gloves else "swings",rigid_swings.bind(gloves))
  variant(variant(arc,"tracks",tracked),"march",march)
 for source in walks:variant(source,"horizon",horizon)
 var dyes:=walks.map(func(source):return variant(source,"palette",dyed))
 variant(variant(ACTOR,"tracks",tracked),"gate",torn)
 variant(preload("res://world/pine.gdshader"),"broadleaf",broadleaf)
 variant(load("res://skills/fetter.gdshader"),"riveted",riveted)
 var ghost:Shader=load("res://skills/double.gdshader")
 variant(ghost,"tracks",tracked)
 variant(ghost,"wash",washed)
 variant(load("res://deeds/father/echo.gdshader"),"tracks",tracked)
 var rest:=variants.values().filter(func(shader):return shader!=titan and shader!=dyes[1])
 return [titan,dyes[1],ACTOR]+rest
