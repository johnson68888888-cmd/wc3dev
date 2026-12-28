# The great single things of the arcane court's master: the star carved in the ground, the lion, the castle in the book,
# the black sun with its shadow, and bodies that are not drawn with their kind. The simulation library says where and
# how far each is.
extends Node3D
const WHOLE:=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
const FORMS=["visitor-arc-F1","visitor-arc-S03A","visitor-arc-S07"]
const GLOWS=[Vector3(.62,.3,1.5),Vector3(.12,.48,1.5)]
const FIGURE=preload("res://deeds/figure.gdshader")
var world
var painter
var carving:=MeshInstance3D.new()
var lions:Array[MeshInstance3D]=[]
var castle:=MeshInstance3D.new()
var ball:=MeshInstance3D.new()
var corona:=MeshInstance3D.new()
var shade:=MeshInstance3D.new()
var bodies:Array[MeshInstance3D]=[]
# Which form each body wears now.
var worn:=[-1,-1,-1,-1]
# The walls of eclipse fire part at the lanes of the shadow.
var fire:ShaderMaterial

func field(side:int,joints:int)->PlaneMesh:
 var plane:=PlaneMesh.new()
 plane.size=Vector2.ONE*side
 plane.subdivide_width=joints
 plane.subdivide_depth=joints
 return plane

func build(host,from)->void:
 world=host
 painter=from
 var card:=QuadMesh.new()
 card.size=Vector2(2,2)
 var globe:=SphereMesh.new()
 globe.radius=1.
 globe.height=2.
 for row in [[carving,field(14,27),"carving",2],[shade,field(84,83),"shade",2],[ball,globe,"eclipse",0],
  [corona,card,"corona",8],[castle,world.mesh_for("CASTLE"),"castle",0]]:
  row[0].mesh=row[1]
  row[0].material_override=painter.ink(load("res://deeds/"+row[2]+".gdshader"),row[3])
  add(row[0],row[0]==castle)
 for slot in [["paint",""],["surface_map","-orm"],["bumps","-n"]]:
  castle.material_override.set_shader_parameter(slot[0],world.picture("CASTLE"+slot[1]))
 for i in 4:
  bodies.append(MeshInstance3D.new())
  add(bodies[i],true)
 var desc:Dictionary=world.meshes.BEAST
 var rows:=PackedVector3Array()
 for pose in desc.anchors:
  for p in pose:rows.append(Vector3(p[0],p[1],p[2]))
 world.sim.rig(60000,PackedStringArray(desc.sockets),rows)
 var plain:ShaderMaterial=world.material_for("BEAST",true,Vector3.ONE)
 var mesh:ArrayMesh=world.mesh_for("BEAST")
 for i in 2:
  var node:=MeshInstance3D.new()
  node.mesh=mesh
  node.material_override=posed(preload("res://deeds/lion.gdshader"),plain)
  add(node,true)
  lions.append(node)

func posed(shader:Shader,plain:ShaderMaterial)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=shader
 for key in ["paint","poses","width","rows"]:m.set_shader_parameter(key,plain.get_shader_parameter(key))
 return m

func add(node:MeshInstance3D,shadow:bool)->void:
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.custom_aabb=WHOLE
 node.hide()
 add_child(node)

# The mesh and the pictures are those her kind is drawn with.
func dress(slot:int,form:int)->void:
 worn[slot]=form
 for k in world.rules.units.size():
  var u:Dictionary=world.rules.units[k]
  if u.get("model",u.key)!=FORMS[form]:continue
  var id:String=u.uid+"|"+FORMS[form]
  world.ensure_part(world,k,id)
  var plain:ShaderMaterial=world.squads[id].material_override
  var m:=posed(FIGURE,plain)
  for key in ["surface_map","bumps","finish"]:m.set_shader_parameter(key,plain.get_shader_parameter(key))
  m.set_shader_parameter("shadow",slot<2)
  if slot<2:m.set_shader_parameter("glow",GLOWS[form])
  painter.clocks.erase(bodies[slot].material_override)
  painter.clocks.append(m)
  bodies[slot].mesh=world.pieces[FORMS[form]]
  bodies[slot].material_override=m
  return

func four(row:PackedFloat32Array,j:int)->Vector4:
 return Vector4(row[j],row[j+1],row[j+2],row[j+3])

func present(row:PackedFloat32Array)->void:
 carving.visible=row[7]>0.
 if carving.visible:
  carving.material_override.set_shader_parameter("seat",four(row,0))
  carving.material_override.set_shader_parameter("life",four(row,4))
 for i in 2:prowl(lions[i],row,8+i*12)
 castle.visible=row[36]>0.
 if castle.visible:
  castle.transform=Transform3D(Basis(Vector3.UP,row[35]).scaled(Vector3.ONE*row[36]),Vector3(row[32],row[33],row[34]))
  castle.material_override.set_shader_parameter("seat",Vector3(row[32],row[34],row[35]))
  castle.material_override.set_shader_parameter("life",Vector4(row[37],row[38],row[39],row[36]))
 eclipse(row)
 for i in 4:stand(i,row,56+i*20)

func eclipse(row:PackedFloat32Array)->void:
 ball.visible=row[43]>0.
 corona.visible=ball.visible
 if ball.visible:
  var at:=Vector3(row[40],row[41],row[42])
  var r:=row[43]
  var life:=Vector3(row[44],row[45],row[46])
  var slim:=r/sqrt(row[47])
  ball.transform=Transform3D(Basis.from_scale(Vector3(slim,r*row[47],slim)),at)
  ball.material_override.set_shader_parameter("life",life)
  corona.material_override.set_shader_parameter("life",life)
  corona.material_override.set_shader_parameter("seat",Vector4(at.x,at.y,at.z,r/.36))
 shade.visible=row[51]>0.
 for m in [shade.material_override,fire]:
  m.set_shader_parameter("at_",four(row,48))
  m.set_shader_parameter("mood",four(row,52))

func prowl(node:MeshInstance3D,row:PackedFloat32Array,j:int)->void:
 var tall:=row[j+5]
 node.visible=tall>0.
 if not node.visible:return
 node.transform=Transform3D(Basis(Vector3.UP,row[j+3]-PI*.5).scaled(Vector3.ONE*tall*.5),Vector3(row[j],row[j+1],row[j+2]))
 var m:ShaderMaterial=node.material_override
 m.set_shader_parameter("pose",row[j+4])
 m.set_shader_parameter("gone",row[j+6])
 m.set_shader_parameter("grain",7./tall)
 m.set_shader_parameter("front",four(row,j+8))

func stand(i:int,row:PackedFloat32Array,j:int)->void:
 var node:=bodies[i]
 # A row without a size is empty. One that is not there yet is only made ready.
 var there:=row[j+5]>0.
 if there and worn[i]!=int(row[j+13]):dress(i,int(row[j+13]))
 node.visible=there and row[j+14]>0.
 if not node.visible:return
 var turned:=Basis(Vector3(row[j],row[j+4],row[j+8]),Vector3(row[j+1],row[j+5],row[j+9]),Vector3(row[j+2],row[j+6],row[j+10]))
 node.transform=Transform3D(turned,Vector3(row[j+3],row[j+7],row[j+11]))
 var m:ShaderMaterial=node.material_override
 m.set_shader_parameter("pose",row[j+12])
 m.set_shader_parameter("veil",Vector4(row[j+14],row[j+15],row[j+16],row[j+19]))
 m.set_shader_parameter("seam",Vector2(row[j+17],row[j+18]))
