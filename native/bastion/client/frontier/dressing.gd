# Stands what dresses the domains where the map has it (layer.dress: what, x, z, yaw, size). Its feet are solid ground
# in the land's own cells.
extends Node3D
const STUFF=preload("res://frontier/dressing.gdshader")
const Surface=preload("res://world/prop_surface.gd")
var view
var look:Dictionary
var meshes:Dictionary
var inks:={}
var shapes:={}

func prepare(host,field,rows:Array)->void:
 view=host
 var goods:Dictionary=view.read_json("props")
 look=goods.dress
 meshes=goods.meshes
 var skins:={}
 for row in rows:
  for kind in ["","-n","-orm"]:skins[key(row[0])+kind]=true
 view.prefetch(skins.keys())
 for row in rows:stand(field,row)

static func key(what:String)->String:return "prop-dress-"+what

func stand(field,row:Array)->void:
 if field.salvage.battlefield(view,self,row):return
 var what:String=row[0]
 if not shapes.has(what):
  shapes[what]=view.works.forms.shape(meshes[key(what)][0])
  inks[what]=ink(field,what)
 var p:=Vector2(row[1],row[2])
 var place:=Transform3D(Basis(Vector3.UP,row[3]).scaled(Vector3.ONE*float(row[4])),
  Vector3(p.x,view.elevation(p)-float(look.sink)*float(row[4]),p.y))
 for i in 2:
  var body:=MeshInstance3D.new()
  body.mesh=shapes[what][i]
  body.material_override=inks[what]
  body.transform=place
  body.visibility_range_begin=0. if i==0 else float(look.fine)
  body.visibility_range_end=float(look.fine) if i==0 else float(look.last)
  add_child(body)

func ink(field,what:String)->ShaderMaterial:
 var m:ShaderMaterial=field.paint(STUFF)
 Surface.apply(m,key(what))
 m.set_shader_parameter("paint",view.picture(key(what)))
 m.set_shader_parameter("bumps",view.picture(key(what)+"-n"))
 m.set_shader_parameter("orm",view.picture(key(what)+"-orm"))
 m.set_shader_parameter("breath",look.breath)
 m.set_shader_parameter("rate",look.rate)
 var kind:String=look.lit.get(what,"")
 if kind.is_empty():return m
 var glow:Dictionary=look.glow[kind]
 m.set_shader_parameter("tone",Vector3(glow.tone[0],glow.tone[1],glow.tone[2]))
 m.set_shader_parameter("rich",Vector3(glow.rich[0],glow.rich[1],glow.rich[2]))
 m.set_shader_parameter("from",glow.from)
 return m
