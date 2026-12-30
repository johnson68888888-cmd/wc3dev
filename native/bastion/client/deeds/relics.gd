# Relic geometry, materials and card chains for the arcane court.
extends "res://deeds/canvas.gd"

const CARD=preload("res://deeds/card.gdshader")
const FORCE=preload("res://deeds/force.gdshader")
const Torn=preload("res://deeds/torn.gd")
# Picture, what of it burns, between which values, in what light, and how much gathers at the outline.
const RELICS=[
 ["judgeFeather",Vector3(1,0,-1),Vector2(.08,.4),Vector3(2.6,1.5,.35),.5],
 ["quartz"],
 ["star"],
 ["fang"],
 ["fulgur"],
 ["wingBlade",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.4,3),.08],
 ["cannonRing",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.6,1.5,3.2),.03],
 ["verdictBlade",Vector3(-1,0,1),Vector2(.1,.4),Vector3(.8,1.4,2.6),.05],
 ["slab"],
 ["block"],
]
# Ground torn up: how thick for its width and how far it narrows downwards. A fang is one splinter of rock.
const BROKEN={"fang":[],"slab":[.3,.14],"block":[.6,.42]}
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
const CORONA=[Vector3(.03,.006,.09),Vector3(.3,.07,1.05),Vector3(1.35,.85,2.4)]
const ECLIPSE=[Vector3(.05,.004,.004),Vector3(.8,.07,.008),Vector3(1.9,.62,.08)]
# Night, chasm, glass, pit: metres across, and which lies over which.
const FLOORS=[[40,2],[46,2],[46,2],[46,2]]
var floors:Array[MeshInstance3D]=[]
var drapes:Array[ShaderMaterial]=[]
var star:MeshInstance3D
const Court=preload("res://deeds/court.gd")
var great:Court
var eclipse_fire:ShaderMaterial
var domes:Array[MeshInstance3D]=[]
var bells:Array[MeshInstance3D]=[]
var sod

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

# A fluted round, its nose along +x and at the middle.
const ROUND=[[0.,-.49],[.054,-.49],[.073,-.46],[.073,-.39],[.06,-.38],[.06,-.35],[.072,-.34],[.072,-.155],[.058,-.09],
 [.038,-.042],[0.,0.]]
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
 await onward
 var iron:=ShaderMaterial.new()
 iron.shader=preload("res://deeds/chain.gdshader")
 layer(link(),iron,true)
 await onward
 await onward
 var omens:=[crescent(),QuadMesh.new(),QuadMesh.new(),band()]
 omens[1].size=Vector2(2,2)
 omens[2].size=Vector2(2.16,2.16)
 for i in 4:
  var o:=ink(preload("res://deeds/omen.gdshader"),[8,8,7,7][i])
  o.set_shader_parameter("kind",i)
  layer(omens[i],o)
  await onward
 var folio:=ShaderMaterial.new()
 folio.shader=preload("res://deeds/folio.gdshader")
 folio.set_shader_parameter("paint",world.picture("FOLIO"))
 drapes.append(folio)
 layer(page(),folio,true)
 await onward
 eclipse_fire=blaze(ECLIPSE,2)
 await onward
 eclipse_fire.set_shader_parameter("curl",.62)
 layer(ball(.17),ink(preload("res://deeds/clot.gdshader"),2))
 await onward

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
 return preload("res://world/batches.gd").triangles(data)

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
 return preload("res://world/batches.gd").triangles(data)

func place(node:MeshInstance3D)->void:
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 node.hide()
 add_child(node)
