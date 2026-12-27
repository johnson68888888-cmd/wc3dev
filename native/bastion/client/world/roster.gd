# Cache shared unit skins and all camera levels of the regular army before releasing input.
extends "res://geometry.gd"
const LEVELS=["","-mass","-horizon"]
var squads:={}
var surfaces:={}
var vertex_paint:Shader
var roster:=[]
var rules:Dictionary

func picture(key:String)->Texture2D:
 if not surfaces.has(key):surfaces[key]=super.picture(key)
 return surfaces[key]

func tex(key:String)->Texture2D:
 var img:=Image.load_from_file(folder+key+".webp")
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func prepare_army(host)->void:
 for k in rules.units.size():
  var u:Dictionary=rules.units[k]
  var variants:=[]
  for suffix in LEVELS:
   var name_key:String=u.get("model",u.key)
   if meshes.has(name_key+suffix):name_key+=suffix
   var parts:Array=[name_key]+u.gear
   if k==24 or u.get("role","")=="hammer-guard":parts=[name_key,"hammer"+suffix]
   if u.has("model"):parts=parts.map(func(part):return "contract:"+part)
   variants.append(parts)
   if k<6 or k in [10,11,12,13,24]:
    for part in parts:ensure_part(host,k,part)
  roster.append(variants)

func ensure_part(host,k:int,part:String)->void:
 if squads.has(part):return
 var ally:bool=k<10 or k in [15,24] or rules.units[k].get("contract",false)
 var color:=Vector3(1.34,1.48,1.65) if ally else Vector3(1.,1.05,.91)
 if part.begins_with("contract:"):
  var key:=part.trim_prefix("contract:")
  if not squads.has(key):ensure_part(host,25,key)
  var source:MultiMeshInstance3D=squads[key]
  var signed:ShaderMaterial=source.material_override.duplicate()
  signed.set_shader_parameter("tint",color)
  squads[part]=host.batch(source.multimesh.mesh,signed,true)
  squads[part].visible=false
  return
 var ink:=material_for(part,false,color)
 if meshes[part].get("palette",false):
  if not vertex_paint:
   vertex_paint=Shader.new()
   var src:String=ink.shader.code.replace("varying float hit;","varying vec3 dye;\nvarying float hit;")
   src=src.replace("void vertex(){","void vertex(){\n dye=textureLod(paint,UV,0.).rgb;")
   vertex_paint.code=src.replace("texture(paint,UV).rgb","dye")
  ink.shader=vertex_paint
 if meshes[part].has("glow"):
  ink.set_shader_parameter("glow_mask",tex(part+"Emissive-0"))
  ink.set_shader_parameter("surface_map",tex(part+"MetallicRoughness-3"))
  ink.set_shader_parameter("glow_power",meshes[part].glow)
 squads[part]=host.batch(mesh_for(part),ink,true)
 squads[part].visible=false
