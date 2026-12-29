# Prepare and display sky forge and arcane court effects from the simulation.
extends "res://deeds/relics.gd"

func land()->void:
 if ready_:relief(grounded())

func grounded()->Array:
 var list:=dread.inks+[soil,layers[7].material_override,layers[8].material_override]
 for f in floors:list.append(f.material_override)
 for node in [great.carving,great.shade,great.castle]:list.append(node.material_override)
 for m in drapes:list.append(m)
 return list

func build()->void:
 for k in world.rules.units.size():
  var unit:Dictionary=world.rules.units[k]
  var info:Dictionary=world.meshes.get(unit.get("model",unit.key),{})
  if not info.has("sockets"):continue
  var rows:=rig_anchors(info)
  world.sim.rig(k,PackedStringArray(info.sockets),rows)
 for row in [[FORCE,0,7],[FORCE,1,6],[FORCE,2,3],[CARD,0,4],[CARD,3,4],[CARD,4,6]]:
  var m:=ink(row[0],row[2])
  m.set_shader_parameter("kind",row[1])
  if row[0]==FORCE:m.set_shader_parameter("fibre",Hearth.weave())
  layer(QuadMesh.new(),m)
  await onward
 layer(QuadMesh.new(),ink(preload("res://deeds/ribbon.gdshader"),5))
 await onward
 for blue in [false,true]:
  blaze(BLUE if blue else GOLD,2)
 layer(ball(.17),ink(preload("res://deeds/slag.gdshader"),2))
 await onward
 build_sky()
 await onward
 layer(Torn.ball(18,10),Torn.chunk(world,false,.5),true)
 await onward
 layer(Torn.tile(),Torn.slab(world,false,.24,.2,Vector2(1.,.8)),true)
 await onward
 await build_relics()
 await court()
 await calamity()
 await onward
 # A short lab visit can end at any yield. Own the five court meshes in the same frame they are created.
 great=Court.new()
 great.fire=eclipse_fire
 add_child(great)
 great.build(world,self)
 await onward
 sheet(preload("res://deeds/scorch.gdshader"))
 prepare_dread()
 await onward
 sod=preload("res://deeds/sod.gd").new(self)
 ready_=true
 land()

func build_sky()->void:
 for i in FLOORS.size():
  var f:=MeshInstance3D.new()
  var plane:=PlaneMesh.new()
  plane.size=Vector2.ONE*FLOORS[i][0]
  plane.subdivide_width=FLOORS[i][0]-1
  plane.subdivide_depth=FLOORS[i][0]-1
  f.mesh=plane
  f.material_override=ink(HEAVEN,FLOORS[i][1])
  f.material_override.set_shader_parameter("kind",i)
  f.material_override.set_shader_parameter("cliff",world.tex("cliff"))
  place(f)
  floors.append(f)
  await onward
 var globe:=SphereMesh.new()
 globe.radius=1.
 globe.height=2.
 globe.radial_segments=48
 globe.rings=32
 star=MeshInstance3D.new()
 star.mesh=globe
 star.material_override=ink(preload("res://deeds/star.gdshader"),7)
 place(star)

func build_relics()->void:
 for row in RELICS:
  if row[0] in ["fulgur","quartz","star"]:
   var glass:=ShaderMaterial.new()
   glass.shader={"fulgur":preload("res://deeds/fulgur.gdshader"),"quartz":preload("res://deeds/ice.gdshader"),
    "star":preload("res://deeds/starstone.gdshader")}[row[0]]
   if row[0]=="quartz":
    for key in ["grows","amethyst"]:glass.set_shader_parameter(key,true)
   layer(Torn.ball(24,14),glass,true)
   await onward
   continue
  if BROKEN.has(row[0]):
   var cut:Array=BROKEN[row[0]]
   if cut.is_empty():layer(Torn.ball(24,14),Torn.chunk(world,true,.8),true)
   else:layer(Torn.tile(),Torn.slab(world,true,cut[0],cut[1],Vector2.ONE),true)
   continue
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/relic.gdshader")
  m.set_shader_parameter("paint",world.picture(row[0]))
  m.set_shader_parameter("bump",world.picture(row[0]+"-normal"))
  m.set_shader_parameter("burns",row[1])
  m.set_shader_parameter("between",row[2])
  m.set_shader_parameter("light",row[3])
  m.set_shader_parameter("rim",row[4])
  layer(world.mesh_for(row[0]),m,true)
  await onward
 var claw:=ink(preload("res://deeds/ghost.gdshader"),6)
 claw.set_shader_parameter("paint",world.picture("starClaw"))
 layer(world.mesh_for("starClaw"),claw)
 await onward

func court()->void:
 for i in SPELLS.size():
  # Flames and beds of fire are sheaves of tongues, never cards.
  var burns:bool=i in [4,5]
  var m:=ink(FLAMES if burns else SPELL,SPELLS[i])
  if burns:
   layer(Hearth.sheaf(m,i==5),m)
   await onward
   continue
  m.set_shader_parameter("kind",i)
  layer(QuadMesh.new(),m)
  await onward
 # Splinters, spires, and crags that grow with six sides.
 for i in 3:
  var ice:=ShaderMaterial.new()
  ice.shader=preload("res://deeds/ice.gdshader")
  ice.set_shader_parameter("grows",i==2)
  layer(Torn.ball(14,8) if i==0 else Torn.ball(24,14),ice,true)
  await onward
 var page:=ShaderMaterial.new()
 page.shader=preload("res://deeds/leaf.gdshader")
 layer(leaf(),page,true)
 await onward
 for key in WARES:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/ware.gdshader")
  for slot in [["paint",""],["surface_map","-orm"],["bumps","-n"]]:m.set_shader_parameter(slot[0],
   world.picture(key+slot[1]))
  layer(world.mesh_for(key),m,true)
  await onward
 await master()
 var half:=SphereMesh.new()
 half.radius=1.
 half.height=1.
 half.is_hemisphere=true
 half.radial_segments=72
 half.rings=30
 for i in 6:
  var d:=MeshInstance3D.new()
  d.mesh=half
  d.material_override=ink(preload("res://deeds/ward.gdshader"),8)
  place(d)
  domes.append(d)

# Liquids of the calamities, walls then drops: bile, blood, her blood, grave fire. Then
# holes, pools, grooves, spills and
# dusk, and bones.
const LIQUIDS=[[Vector3(.035,.036,.004),Vector3(.23,.2,.028)],[Vector3(.014,.001,.001),Vector3(.1,.006,.006)],
 [Vector3(.03,.0008,.002),Vector3(.24,.006,.012)]]
func calamity()->void:
 for i in 2:
  for c in LIQUIDS:
   var m:=ink(preload("res://deeds/ichor.gdshader") if i==0 else preload("res://deeds/gore.gdshader"),0)
   m.set_shader_parameter("deep",c[0])
   m.set_shader_parameter("pale",c[1])
   m.set_shader_parameter("calm",.15)
   if i==0:drapes.append(m)
   layer(wall(288,14) if i==0 else ball(.145),m,i==1)
   await onward
  if i==0:blaze(GRAVE,2)
  else:layer(ball(.17),ink(preload("res://deeds/cinder.gdshader"),0))
 for i in 5:
  var m:=ink(preload("res://deeds/patch.gdshader"),2 if i==4 else 1)
  m.set_shader_parameter("kind",i)
  drapes.append(m)
  var flat_:=PlaneMesh.new()
  flat_.size=Vector2.ONE
  flat_.subdivide_width=19
  flat_.subdivide_depth=19
  layer(flat_,m)
  await onward
 var bone:=ink(preload("res://deeds/bone.gdshader"),0)
 bone.set_shader_parameter("paint",world.picture("K24"))
 bone.set_shader_parameter("orm",world.picture("K24-orm"))
 for i in 4:layer(world.mesh_for("bone"+str(i)),bone,true)
 for key in ["ramSpike","shedPlate"]:
  var iron:=ink(preload("res://deeds/forged.gdshader"),0)
  iron.set_shader_parameter("paint",world.picture(key))
  layer(world.mesh_for(key),iron,true)
  await onward
 layer(cord(),ink(preload("res://deeds/sinew.gdshader"),0),true)
 await onward
 await preload("res://deeds/night.gd").build(self)
 await preload("res://deeds/blood.gd").build(self)
 await fleet()

# Rockets, the great missile and brass, as they fly from the machine towers.
func fleet()->void:
 for key in ["T07","T09"]:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/ware.gdshader")
  world.prefetch(["mech-"+key,"mech-"+key+"-n","mech-"+key+"-orm"])
  for slot in [["paint",""],["surface_map","-orm"],["bumps","-n"]]:m.set_shader_parameter(slot[0],
   world.picture("mech-"+key+slot[1]))
  layer(world.works.forms.shape(world.works.forms.table["flown-"+key][0])[0],m,true)
  await onward
 var brass:=StandardMaterial3D.new()
 brass.albedo_color=Color(.72,.47,.2)
 brass.metallic=.9
 brass.roughness=.34
 layer(cartridge(),brass,true)
 await onward
 var half:=SphereMesh.new()
 half.radius=1.
 half.height=1.
 half.is_hemisphere=true
 half.radial_segments=72
 half.rings=36
 for i in 4:
  var d:=MeshInstance3D.new()
  d.mesh=half
  d.material_override=ink(preload("res://deeds/shell.gdshader"),7)
  place(d)
  bells.append(d)

func bubbles(row:PackedFloat32Array)->void:
 for i in bells.size():
  var d:=bells[i]
  var j:=i*48
  d.visible=j<row.size()
  if not d.visible:continue
  d.position=Vector3(row[j],row[j+1],row[j+2])
  d.scale=Vector3.ONE*row[j+3]
  var m:ShaderMaterial=d.material_override
  m.set_shader_parameter("life",Vector4(row[j+4],row[j+5],row[j+6],row[j+3]))
  var dents:=PackedVector4Array()
  for k in 10:dents.append(Vector4(row[j+8+k*4],row[j+9+k*4],row[j+10+k*4],row[j+11+k*4]))
  m.set_shader_parameter("dents",dents)

func shields(row:PackedFloat32Array)->void:
 for i in domes.size():
  var d:=domes[i]
  var j:=i*40
  d.visible=j<row.size() and row[j+6]>0.
  if not d.visible:continue
  d.position=Vector3(row[j],row[j+1],row[j+2])
  d.scale=Vector3.ONE*row[j+3]
  var m:ShaderMaterial=d.material_override
  m.set_shader_parameter("life",Vector3(row[j+4],row[j+5],row[j+6]))
  m.set_shader_parameter("hue",Vector3(.35,1.25,.95) if row[j+7]>0. else Vector3(.75,.5,1.9))
  m.set_shader_parameter("calmness",.32 if row[j+7]>0. else 1.)
  var dents:=PackedVector4Array()
  for k in 8:dents.append(Vector4(row[j+8+k*4],row[j+9+k*4],row[j+10+k*4],row[j+11+k*4]))
  m.set_shader_parameter("dents",dents)

func skies(row:PackedFloat32Array)->void:
 for i in floors.size():
  var j:=i*8
  floors[i].visible=row[j+7]>0.
  if row[j+7]==0.:continue
  var m:ShaderMaterial=floors[i].material_override
  m.set_shader_parameter("dial",Vector4(row[j],row[j+1],row[j+2],row[j+3]))
  m.set_shader_parameter("life",Vector3(row[j+4],row[j+5],row[j+6]))
  m.set_shader_parameter("corner",Vector2(row[j],row[j+1]).round())
 var s:=floors.size()*8
 star.visible=row[s+3]>.03 and row[s+5]<1.
 if not star.visible:return
 star.basis=Basis.from_euler(Vector3(row[s+7],row[s+6],0.)).scaled(Vector3.ONE*row[s+3])
 star.position=Vector3(row[s],row[s+1],row[s+2])
 star.material_override.set_shader_parameter("life",Vector3(row[s+4],row[s+5],row[s+8]))

func present(back:float,dt:float)->void:
 var eye:Vector3=world.cam.global_position
 if not world.sim.blaze(back,dt,world.focus,eye):
  if shown:
   for node in layers:node.hide()
   for node in floors+domes+bells:node.hide()
   star.hide()
   great.hide()
   dread.rest()
   sod.present(PackedFloat32Array())
   ground.hide()
   shown=false
  return
 whole()
 Torn.borrow(world)
 shown=true
 great.show()
 tick(back)
 for i in layers.size():world.upload(layers[i],world.sim.embers(i))
 skies(world.sim.heavens())
 shields(world.sim.wards())
 bubbles(world.sim.bubbles())
 sod.present(world.sim.sods(true))
 dread.present(world.sim.dreads(true),maxf(0.,world.current.step-back)*.05)
 great.present(world.sim.grandeur())
 remember(world.sim.scorch_map())
 var hit:Vector3=world.sim.blaze_jolt()
 if hit.z>.012:world.jolt(Vector2(hit.x,hit.y),minf(.75,hit.z)*1.4)
