# The light, smoke and wreckage of the sky forge and of the arcane court. The simulation library places every stroke.
extends "res://deeds/canvas.gd"
const CARD=preload("res://deeds/card.gdshader")
const FORCE=preload("res://deeds/force.gdshader")
# Picture, what of it burns, between which values, in what light, and how much gathers at the outline.
const RELICS=[
 ["judgeFeather",Vector3(1,0,-1),Vector2(.08,.4),Vector3(2.6,1.5,.35),.5],
 ["starCrystal",Vector3(0,-1,1),Vector2(.02,.3),Vector3(1.5,.35,2.6),.5],
 ["starCore",Vector3(0,-1,1),Vector2(.05,.3),Vector3(2,.4,2.9),.35],
 ["tornBoulder",Vector3(1,0,-1),Vector2(.14,.42),Vector3(3,.95,.12),0.],
 ["iceSpire",Vector3.ZERO,Vector2.ZERO,Vector3(2.6,.7,.08),0.],
 ["voltSpire",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.5,1.5,3.2),.2],
 ["wingBlade",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.4,3),.08],
 ["cannonRing",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.5,3.2),.03],
 ["verdictBlade",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.8,1.4,2.6),.05],
 ["crustSlab",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.2,2.6),0.],
 ["crustBlock",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.8,1.8,3.8),0.],
]
const SPELL=preload("res://deeds/spell.gdshader")
const FLAMES=preload("res://fire/cluster.gdshader")
const Hearth=preload("res://fire/hearth.gd")
# Which card lies over which: glints, rifts, frost, cracks, flames, beds of fire, columns of heat.
const SPELLS=[9,7,2,2,5,5,3]
const WARES=["W02","W05","W10","W11"]
const HEAVEN=preload("res://deeds/heaven.gdshader")
const BLAZE=preload("res://deeds/blaze.gdshader")
# Fire where it goes out, in the body and at the root: gold, blue, of the grave, of the corona, of the eclipse.
const GOLD=[Vector3(.16,.02,.003),Vector3(1.05,.2,.012),Vector3(2.2,1.,.16)]
const BLUE=[Vector3(.01,.02,.1),Vector3(.05,.28,1.25),Vector3(.75,1.35,2.4)]
const GRAVE=[Vector3(.004,.03,.02),Vector3(.03,.62,.3),Vector3(.75,1.9,1.)]
const CORONA=[Vector3(.2,.03,.004),Vector3(1.2,.3,.025),Vector3(2.3,1.3,.34)]
const ECLIPSE=[Vector3(.05,.004,.004),Vector3(.8,.07,.008),Vector3(1.9,.62,.08)]
# Night, chasm, glass, pit: metres across, and which lies over which.
const FLOORS=[[40,2],[46,2],[46,2],[46,2]]
var floors:Array[MeshInstance3D]=[]
var drapes:Array[ShaderMaterial]=[]
var star:MeshInstance3D
const Court=preload("res://deeds/court.gd")
var great:Court
var domes:Array[MeshInstance3D]=[]
var bells:Array[MeshInstance3D]=[]
var sod
var dread:=preload("res://deeds/dread/dread.gd").new()

func land()->void:
 if ready_:relief(grounded())

func grounded()->Array:
 var list:=dread.inks+[soil,layers[7].material_override,layers[8].material_override]
 for f in floors:list.append(f.material_override)
 for i in range(45,48):list.append(layers[i].material_override)
 for node in [great.carving,great.shade,great.castle]:list.append(node.material_override)
 for m in drapes:list.append(m)
 return list

func build()->void:
 for k in world.rules.units.size():
  var unit:Dictionary=world.rules.units[k]
  var info:Dictionary=world.meshes.get(unit.get("model",unit.key),{})
  if not info.has("sockets"):continue
  var rows:=PackedVector3Array()
  for pose in info.anchors:
   for p in pose:rows.append(Vector3(p[0],p[1],p[2]))
  world.sim.rig(k,PackedStringArray(info.sockets),rows)
 ready_=true
 for row in [[FORCE,0,7],[FORCE,1,6],[FORCE,2,3],[CARD,0,4],[CARD,3,4],[CARD,4,6]]:
  var m:=ink(row[0],row[2])
  m.set_shader_parameter("kind",row[1])
  if row[0]==FORCE:m.set_shader_parameter("fibre",Hearth.weave())
  layer(QuadMesh.new(),m)
 layer(QuadMesh.new(),ink(preload("res://deeds/ribbon.gdshader"),5))
 for blue in [false,true]:
  blaze(BLUE if blue else GOLD,2)
 layer(ball(.17),ink(preload("res://deeds/slag.gdshader"),2))
 for i in FLOORS.size():
  var f:=MeshInstance3D.new()
  var plane:=PlaneMesh.new()
  plane.size=Vector2.ONE*FLOORS[i][0]
  plane.subdivide_width=FLOORS[i][0]-1
  plane.subdivide_depth=FLOORS[i][0]-1
  f.mesh=plane
  f.material_override=ink(HEAVEN,FLOORS[i][1])
  f.material_override.set_shader_parameter("kind",i)
  place(f)
  floors.append(f)
 var globe:=SphereMesh.new()
 globe.radius=1.
 globe.height=2.
 globe.radial_segments=48
 globe.rings=32
 star=MeshInstance3D.new()
 star.mesh=globe
 star.material_override=ink(preload("res://deeds/star.gdshader"),7)
 place(star)
 for key in ["schist","basalt"]:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/rubble.gdshader")
  m.set_shader_parameter("paint",world.picture(key))
  m.set_shader_parameter("slab",key=="basalt")
  layer(world.mesh_for(key),m,true)
 for row in RELICS:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/relic.gdshader")
  var file:String="crustSlab" if row[0]=="crustBlock" else row[0]
  m.set_shader_parameter("paint",world.picture(file))
  if row[0]=="crustSlab":m.set_shader_parameter("tone",Vector3(2.5,2.15,1.8))
  if row[0]=="crustBlock":m.set_shader_parameter("tone",Vector3(2.1,1.85,1.6))
  if file=="crustSlab":m.set_shader_parameter("lift",Vector3(.02,.016,.012))
  m.set_shader_parameter("fang",row[0]=="iceSpire")
  if row[0]!="iceSpire":m.set_shader_parameter("bump",world.picture(file+"-normal"))
  m.set_shader_parameter("burns",row[1])
  m.set_shader_parameter("between",row[2])
  m.set_shader_parameter("light",row[3])
  m.set_shader_parameter("rim",row[4])
  layer(world.mesh_for(row[0]),m,true)
 var claw:=ink(preload("res://deeds/ghost.gdshader"),6)
 claw.set_shader_parameter("paint",world.picture("starClaw"))
 layer(world.mesh_for("starClaw"),claw)
 great=Court.new()
 court()
 calamity()
 add_child(great)
 great.build(world,self)
 sheet(preload("res://deeds/scorch.gdshader"))
 add_child(dread)
 dread.prepare(self)
 sod=preload("res://deeds/sod.gd").new(self)
 relief(grounded())

# A layer of fires thrown up along rings and lines, in one of the colours above.
func blaze(tone:Array,order:int)->ShaderMaterial:
 const COUNT:=240
 var m:=ink(BLAZE,order)
 m.set_shader_parameter("fibre",Hearth.weave())
 m.set_shader_parameter("many",float(COUNT))
 for i in 3:m.set_shader_parameter(["low","mid","hot"][i],tone[i])
 drapes.append(m)
 layer(Hearth.strips(COUNT,6),m)
 return m

func court()->void:
 for i in SPELLS.size():
  # Flames and beds of fire are sheaves of tongues, never cards.
  var burns:bool=i in [4,5]
  var m:=ink(FLAMES if burns else SPELL,SPELLS[i])
  if burns:
   layer(Hearth.sheaf(m,i==5),m)
   continue
  m.set_shader_parameter("kind",i)
  layer(QuadMesh.new(),m)
 var ice:=ShaderMaterial.new()
 ice.shader=preload("res://deeds/ice.gdshader")
 for key in ["iceShard","iceSpire","starCrystal"]:layer(world.mesh_for(key),ice,true)
 var page:=ShaderMaterial.new()
 page.shader=preload("res://deeds/leaf.gdshader")
 layer(leaf(),page,true)
 for key in WARES:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/ware.gdshader")
  for slot in [["paint",""],["surface_map","-orm"],["bumps","-n"]]:m.set_shader_parameter(slot[0],world.picture(key+slot[1]))
  layer(world.mesh_for(key),m,true)
 master()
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

# Liquids of the calamities, walls then drops: bile, blood, her blood, grave fire. Then holes, pools, grooves, spills and
# dusk, and bones.
const LIQUIDS=[[Vector3(.035,.036,.004),Vector3(.23,.2,.028)],[Vector3(.014,.001,.001),Vector3(.1,.006,.006)],
 [Vector3(.05,.001,.003),Vector3(.44,.008,.018)]]
func calamity()->void:
 for i in 2:
  for c in LIQUIDS:
   var m:=ink(preload("res://deeds/ichor.gdshader") if i==0 else preload("res://deeds/gore.gdshader"),0)
   m.set_shader_parameter("deep",c[0])
   m.set_shader_parameter("pale",c[1])
   m.set_shader_parameter("calm",.15)
   if i==0:drapes.append(m)
   layer(wall(288,14) if i==0 else ball(.145),m,i==1)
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
 var bone:=ink(preload("res://deeds/bone.gdshader"),0)
 bone.set_shader_parameter("paint",world.picture("K24"))
 bone.set_shader_parameter("orm",world.picture("K24-orm"))
 for i in 4:layer(world.mesh_for("bone"+str(i)),bone,true)
 for key in ["ramSpike","shedPlate"]:
  var iron:=ink(preload("res://deeds/forged.gdshader"),0)
  iron.set_shader_parameter("paint",world.picture(key))
  layer(world.mesh_for(key),iron,true)
 layer(cord(),ink(preload("res://deeds/sinew.gdshader"),0),true)
 preload("res://deeds/night.gd").build(self)
 preload("res://deeds/blood.gd").build(self)
 fleet()

# Rockets, the great missile and brass, as they fly from the machine towers.
func fleet()->void:
 for key in ["T07","T09"]:
  var m:=ShaderMaterial.new()
  m.shader=preload("res://deeds/ware.gdshader")
  world.prefetch(["mech-"+key,"mech-"+key+"-n","mech-"+key+"-orm"])
  for slot in [["paint",""],["surface_map","-orm"],["bumps","-n"]]:m.set_shader_parameter(slot[0],world.picture("mech-"+key+slot[1]))
  layer(world.works.forms.shape(world.works.forms.table["flown-"+key][0])[0],m,true)
 var brass:=StandardMaterial3D.new()
 brass.albedo_color=Color(.72,.47,.2)
 brass.metallic=.9
 brass.roughness=.34
 layer(cartridge(),brass,true)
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

# A fluted round, its nose along +x and at the middle.
const ROUND=[[0.,-.49],[.054,-.49],[.073,-.46],[.073,-.39],[.06,-.38],[.06,-.35],[.072,-.34],[.072,-.155],[.058,-.09],[.038,-.042],[0.,0.]]
func cartridge()->ArrayMesh:
 var st:=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 st.set_smooth_group(-1)
 for i in ROUND.size()-1:
  for j in 12:
   var ring:=[]
   for a in [j,j+1]:
    for k in [i,i+1]:ring.append(Vector3(ROUND[k][1],cos(TAU*a/12.)*ROUND[k][0],sin(TAU*a/12.)*ROUND[k][0]))
   for k in [0,2,1,1,2,3]:st.add_vertex(ring[k])
 st.generate_normals()
 return st.commit()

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

# A cord one metre long, thick where it holds on.
func cord()->ArrayMesh:
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for j in 15:
  var y:=j/14.-.5
  var r:=.25+.45*pow(absf(y)*2.,4.)
  for i in 10:
   var a:=TAU*i/9.
   at.append(Vector3(sin(a)*r,y,cos(a)*r))
   up.append(Vector3(sin(a),0.,cos(a)))
   uv.append(Vector2(i/9.,j/14.))
   if i<9 and j<14:
    var k:=j*10+i
    ix.append_array([k,k+10,k+1,k+1,k+10,k+11])
 return made(at,up,uv,ix)

# Her cards and their chains, edges, cuts, the seal in the air and its hoops.
func master()->void:
 var m:=ShaderMaterial.new()
 m.shader=preload("res://deeds/deck.gdshader")
 m.set_shader_parameter("paint",world.picture("DECK"))
 layer(board(),m,true)
 var iron:=ShaderMaterial.new()
 iron.shader=preload("res://deeds/chain.gdshader")
 layer(link(),iron,true)
 var omens:=[crescent(),QuadMesh.new(),QuadMesh.new(),band()]
 omens[1].size=Vector2(2,2)
 omens[2].size=Vector2(2.16,2.16)
 for i in 4:
  var o:=ink(preload("res://deeds/omen.gdshader"),[8,8,7,7][i])
  o.set_shader_parameter("kind",i)
  layer(omens[i],o)
 var folio:=ShaderMaterial.new()
 folio.shader=preload("res://deeds/folio.gdshader")
 folio.set_shader_parameter("paint",world.picture("FOLIO"))
 layer(page(),folio,true)
 great.fire=blaze(ECLIPSE,2)
 great.fire.set_shader_parameter("curl",.62)
 var frost:=ink(preload("res://deeds/umbra.gdshader"),2)
 frost.set_shader_parameter("calm",.85)
 frost.set_shader_parameter("curl",.62)
 layer(wall(288,14),frost)
 layer(ball(.17),ink(preload("res://deeds/clot.gdshader"),2))

# A page unrolled: UV.x runs from its hinge outwards.
func page()->ArrayMesh:
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for j in 23:
  for i in 31:
   uv.append(Vector2(i/30.,j/22.))
   at.append(Vector3(i/30.,j/22.,0.))
   up.append(Vector3.UP)
   if i<30 and j<22:
    var k:=j*31+i
    ix.append_array([k,k+1,k+32,k+32,k+31,k])
 return made(at,up,uv,ix)

# Triangles from points and texture coordinates, with a normal for every point.
func made(at:PackedVector3Array,up:PackedVector3Array,uv:PackedVector2Array,ix:PackedInt32Array)->ArrayMesh:
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=up
 data[Mesh.ARRAY_TEX_UV]=uv
 data[Mesh.ARRAY_INDEX]=ix
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out

# A card one metre tall with round corners.
func board()->ArrayMesh:
 var rim:=PackedVector2Array()
 for c in [Vector2(.275,-.465),Vector2(.275,.465),Vector2(-.275,.465),Vector2(-.275,-.465)]:
  for k in 5:
   var turn:float=(rim.size()/5-1)*PI*.5+k*PI*.125
   rim.append(c+Vector2(cos(turn),sin(turn))*.035)
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 var n:=rim.size()
 for side in [1.,-1.]:
  var first:=at.size()
  for p in rim:
   at.append(Vector3(p.x,p.y,side*.009))
   up.append(Vector3(0.,0.,side))
   uv.append(p)
  for k in range(1,n-1):
   if side>0.:ix.append_array([first,first+k+1,first+k])
   else:ix.append_array([first,first+k,first+k+1])
 for k in n:
  var first:=at.size()
  var a:=rim[k]
  var b:=rim[(k+1)%n]
  var way:=Vector3(b.y-a.y,a.x-b.x,0.).normalized()
  for p in [a,b]:
   for z in [.009,-.009]:
    at.append(Vector3(p.x,p.y,z))
    up.append(way)
    uv.append(p)
  ix.append_array([first,first+2,first+1,first+1,first+2,first+3])
 return made(at,up,uv,ix)

func link()->ArrayMesh:
 var t:=TorusMesh.new()
 t.inner_radius=.215
 t.outer_radius=.385
 t.rings=16
 t.ring_segments=7
 var data:=t.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 var up:PackedVector3Array=data[Mesh.ARRAY_NORMAL]
 for i in at.size():
  at[i]=Vector3(at[i].x,-at[i].z*1.7,at[i].y)
  up[i]=Vector3(up[i].x,-up[i].z/1.7,up[i].y).normalized()
 return made(at,up,data[Mesh.ARRAY_TEX_UV],data[Mesh.ARRAY_INDEX])

# One metre from middle to tip, bowed forwards and flat. UV.y runs from its edge back into its tail.
func crescent()->ArrayMesh:
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for j in 9:
  for i in 45:
   var u:=i/22.-1.
   var v:=j/8.
   var deep:=.62*pow(maxf(0.,1.-u*u),.7)
   var out:=1.07-v*deep*.55
   at.append(Vector3(sin(u*1.2)*out,.1*v*(1.-u*u),cos(u*1.2)*out-.75-v*deep*.5))
   up.append(Vector3.UP)
   uv.append(Vector2(u,v))
   if i<44 and j<8:
    var k:=j*45+i
    ix.append_array([k,k+1,k+46,k+46,k+45,k])
 return made(at,up,uv,ix)

# One metre in radius. UV.x runs round it.
func band()->ArrayMesh:
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for i in 97:
  var turn:=TAU*i/96.
  for v in 2:
   at.append(Vector3(sin(turn),(v-.5)*.13,cos(turn)))
   up.append(Vector3(sin(turn),0.,cos(turn)))
   uv.append(Vector2(i/96.,v))
  if i<96:ix.append_array([i*2,i*2+1,i*2+3,i*2+3,i*2+2,i*2])
 return made(at,up,uv,ix)

# Paper that bends a little across its width.
func leaf()->ArrayMesh:
 var s:=PlaneMesh.new()
 s.orientation=PlaneMesh.FACE_Z
 s.size=Vector2(.72,1.)
 s.subdivide_width=5
 var data:=s.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 var up:PackedVector3Array=data[Mesh.ARRAY_NORMAL]
 for i in at.size():
  at[i].z=cos(at[i].x*4.)*.09
  up[i]=Vector3(sin(at[i].x*4.)*.36,0.,1.).normalized()
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=up
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out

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

func place(node:MeshInstance3D)->void:
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 node.hide()
 add_child(node)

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
 if not ready_:build()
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
