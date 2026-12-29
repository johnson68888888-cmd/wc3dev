# The water of the sunken court. The simulation library places every stroke. This only uploads the lists and draws them.
extends "res://deeds/canvas.gd"
const SHEET=preload("res://deeds/sheet.gdshader")
const GOB=preload("res://deeds/gob.gdshader")
const CARD=preload("res://deeds/card.gdshader")
const DOME=preload("res://deeds/dome.gdshader")
const HALF=3.75
enum {GOBS,CURTAINS,MISTS,DROPS,HALOS,THREADS,STONES,SPEARS,STREAMS}
var domes:=[]
var whale:MeshInstance3D

func land()->void:
 world.sim.ink_land(world.world_h,world.height_side)
 if ready_:relief([soil,layers[CURTAINS].material_override])

# A bell, not an egg: below its waist it falls outwards to the ground.
func bell()->ArrayMesh:
 var s:=SphereMesh.new()
 s.radius=1.
 s.height=2.
 s.radial_segments=72
 s.rings=47
 var data:=s.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 for i in at.size():
  var p:=at[i]*Vector3(2.5,HALF,2.5)
  var flat_:=Vector2(p.x,p.z)
  if p.y<0. and flat_.length()>.0001:flat_=flat_.normalized()*2.5*(1.+.0315*p.y*p.y)
  at[i]=Vector3(flat_.x,p.y,flat_.y)
 data[Mesh.ARRAY_VERTEX]=at
 return preload("res://world/batches.gd").triangles(data)

func build()->void:
 layer(ball(.034),ink(GOB,2))
 await onward
 var sea:=ink(SHEET,3)
 # A wall of it is deep: it keeps more of the light than a splash does.
 sea.set_shader_parameter("pass_",Vector3(.17,.36,.4))
 sea.set_shader_parameter("keep",Vector3(.012,.05,.06))
 layer(wall(192,14),sea)
 await onward
 for kind in 3:
  var m:=ink(CARD,4+kind)
  m.set_shader_parameter("kind",kind)
  layer(QuadMesh.new(),m)
  await onward
 layer(QuadMesh.new(),ink(preload("res://deeds/thread.gdshader"),6))
 await onward
 var rock:=ShaderMaterial.new()
 rock.shader=preload("res://hero/solid.gdshader")
 rock.set_shader_parameter("paint",world.picture("schist"))
 layer(world.mesh_for("schist"),rock,true)
 await onward
 var shaft:=ShaderMaterial.new()
 shaft.shader=preload("res://deeds/shaft.gdshader")
 shaft.set_shader_parameter("paint",world.picture("tide-spear"))
 layer(world.mesh_for("tide-spear"),shaft,true)
 await onward
 layer(wall(12,5),ink(preload("res://deeds/stream.gdshader"),2))
 await onward
 sheet(preload("res://deeds/ground.gdshader"))
 var shell:=bell()
 for i in 2:
  var node:=MeshInstance3D.new()
  node.mesh=shell
  node.material_override=ink(DOME,5)
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  node.hide()
  add_child(node)
  domes.append(node)
 whale=MeshInstance3D.new()
 whale.mesh=world.mesh_for("tide-whale")
 whale.material_override=world.material_for("tide-whale",true,Vector3.ONE)
 whale.custom_aabb=AABB(Vector3(-20,-20,-20),Vector3(40,40,40))
 whale.hide()
 add_child(whale)
 ready_=true
 relief([soil,layers[CURTAINS].material_override])

func present(back:float,dt:float)->void:
 var busy:bool=world.sim.paint(back,dt,world.focus)
 if not busy:
  if shown:
   for node in layers:node.hide()
   for node in domes:node.hide()
   ground.hide()
   whale.hide()
   shown=false
  return
 whole()
 shown=true
 tick(back)
 for i in layers.size():world.upload(layers[i],world.sim.strokes(i))
 floor_marks()
 veils(world.sim.stroke_domes(),world.sim.stroke_dents())
 leviathan(world.sim.stroke_whale())
 var hit:Vector3=world.sim.stroke_jolt()
 if hit.z>.06:world.jolt(Vector2(hit.x,hit.y),minf(.75,hit.z)*1.4)

func floor_marks()->void:
 remember(world.sim.wet_map())
 var rows:PackedFloat32Array=world.sim.stroke_zones()
 var box:=PackedVector4Array()
 var way:=PackedVector4Array()
 var state:=PackedVector4Array()
 var n:=rows.size()/10
 for i in 10:
  var j:=i*10
  var on:=i<n
  box.append(Vector4(rows[j],rows[j+1],rows[j+4],rows[j+5]) if on else Vector4.ZERO)
  way.append(Vector4(rows[j+2],rows[j+3],rows[j+6],rows[j+7]) if on else Vector4.ZERO)
  state.append(Vector4(rows[j+8],rows[j+9],0,0) if on else Vector4.ZERO)
 soil.set_shader_parameter("box",box)
 soil.set_shader_parameter("way",way)
 soil.set_shader_parameter("state",state)
 soil.set_shader_parameter("zones",n)
 var r:PackedFloat32Array=world.sim.stroke_rift()
 soil.set_shader_parameter("rift",Vector4(r[0],r[1],r[4],r[5]))
 soil.set_shader_parameter("rift_way",Vector2(r[2],r[3]))
 soil.set_shader_parameter("shade",Vector4(r[6],r[7],r[8],r[9]))

func veils(rows:PackedFloat32Array,hits:PackedFloat32Array)->void:
 var used:=0
 for i in domes.size():
  var j:=i*8
  domes[i].visible=j<rows.size()
  if j>=rows.size():continue
  domes[i].position=Vector3(rows[j],rows[j+1]+2.9,rows[j+2])
  var up:=1.-pow(1.-clampf(rows[j+3]/.55,0.,1.),3.)
  var list:=PackedVector4Array()
  for k in 6:
   if k>=int(rows[j+5]):
    list.append(Vector4(0,1,0,0))
    continue
   var yaw:float=hits[used*2]
   var age:float=maxf(0.,hits[used*2+1])
   used+=1
   # It gives, springs back past its place and settles.
   var way:=Vector3(sin(yaw),-.25+.2*sin(yaw*5.+k),cos(yaw)).normalized()
   list.append(Vector4(way.x,way.y,way.z,exp(-age*4.5)*cos(age*15.)))
  var m:ShaderMaterial=domes[i].material_override
  m.set_shader_parameter("dents",list)
  m.set_shader_parameter("life",Vector2(-HALF+up*(HALF*2.+.6),.55+.45*maxf(.2,rows[j+4])))

func leviathan(w:PackedFloat32Array)->void:
 whale.visible=w[5]>=0.
 if not whale.visible:return
 var info:Dictionary=world.meshes["tide-whale"]
 whale.transform=Transform3D(Basis(Vector3.UP,w[3]-PI*.5)*Basis(Vector3.BACK,w[4]),Vector3(w[0],w[1],w[2]))
 # Under the ground it throws no shadow on it.
 whale.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON if w[
  1]>-3. else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 whale.material_override.set_shader_parameter("pose",clampf(w[5]/info.seconds,0.,1.)*(info.poses-1.))
