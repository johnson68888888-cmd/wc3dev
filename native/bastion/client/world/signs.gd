# Batch selection rings, bars, orders and building previews. Local selection updates before the next step.
extends Node3D
const Ids=preload("res://identity.gd")
# For each colour vision: life low and high, may stand and may not.
const TINTS={"off":["#e6260d","#40d933","#33ff44","#ff2415"],
 "redgreen":["#ffb000","#3b9bff","#3b9bff","#ffb000"],
 "blueyellow":["#ff2a60","#33e0d0","#56e2d4","#ff3b6b"]}
const LIFE=.6
var world
var rings:MultiMeshInstance3D
var reach:MultiMeshInstance3D
var bars:MultiMeshInstance3D
var works:MultiMeshInstance3D
var bolts:MultiMeshInstance3D
var marks:MultiMeshInstance3D
var ways:MultiMeshInstance3D
var flags:MultiMeshInstance3D
var cells:MultiMeshInstance3D
var ghosts:MultiMeshInstance3D
var overlay:=ShaderMaterial.new()
var hover:=0
var dirty:=false
var orders:=[]
# The building in hand: kind, both ends of the drag, turned. Empty when there is none.
var held:=[]
var plan:={"plots":PackedFloat32Array(),"reason":""}
var claim:=ImageTexture.new()
var claimed:=""
var glow:=0.
# Where the player's own buildings were last struck, and when, newest last. One place is not named again for 8 s.
var alerts:=[]
var quiet:={}

var bar_mode:=0

# The player's colour vision and which bars to show.
func paint(palette:String,mode:int)->void:
 bar_mode=mode
 var t:Array=TINTS[palette]
 for node in [bars,works]:
  node.material_override.set_shader_parameter("low",Color(t[0]))
  node.material_override.set_shader_parameter("high",Color(t[1]))
 for m in [overlay,cells.material_override]:
  m.set_shader_parameter("free",Color(t[2]))
  m.set_shader_parameter("taken",Color(t[3]))

func ink(shader:Shader,order:int)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=shader
 m.render_priority=order
 m.set_shader_parameter("height_map",world.visual.height_field)
 return m

# A closed band: UV.x counts round, UV.y is 0 on the inner and 1 on the outer edge.
static func band(steps:int)->ArrayMesh:
 var at:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var index:=PackedInt32Array()
 for i in steps+1:
  var dir:=Vector2.from_angle(TAU*i/steps)
  for edge in 2:
   at.append(Vector3(dir.x,0.,dir.y))
   uv.append(Vector2(float(i)/steps,edge))
  if i<steps:index.append_array([i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2])
 return shell(at,uv,index)

static func shell(at:PackedVector3Array,uv:PackedVector2Array,index:PackedInt32Array)->ArrayMesh:
 var rows:=[]
 rows.resize(Mesh.ARRAY_MAX)
 rows[Mesh.ARRAY_VERTEX]=at
 rows[Mesh.ARRAY_TEX_UV]=uv
 rows[Mesh.ARRAY_INDEX]=index
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,rows)
 return mesh

# Two crossed boards for the pole and a pennant at its top.
static func flag()->ArrayMesh:
 var p:=.04
 var at:=PackedVector3Array()
 for side in [Vector3(p,0,0),Vector3(0,0,p)]:
  for v in [-1.,1.]:
   for y in [0.,1.5]:at.append(side*v+Vector3(0,y,0))
 at.append_array([Vector3(0,1.5,0),Vector3(.7,1.255,0),Vector3(0,1.01,0)])
 var uv:=PackedVector2Array()
 uv.resize(at.size())
 return shell(at,uv,PackedInt32Array([0,1,2,1,3,2,4,5,6,5,7,6,8,9,10]))

func layer(mesh:Mesh,mat:Material)->MultiMeshInstance3D:
 var node:MultiMeshInstance3D=world.batch(mesh,mat,false)
 world.remove_child(node)
 add_child(node)
 node.hide()
 return node

func prepare(host)->void:
 world=host
 var ring:=preload("res://world/ring.gdshader")
 rings=layer(band(48),ink(ring,3))
 reach=layer(band(192),ink(ring,3))
 var bar:=ink(preload("res://world/bar.gdshader"),6)
 bars=layer(QuadMesh.new(),bar)
 works=layer(QuadMesh.new(),bar)
 await world.breathe()
 bolts=layer(QuadMesh.new(),ink(preload("res://world/bolt.gdshader"),9))
 var disc:=PlaneMesh.new()
 disc.size=Vector2.ONE
 disc.subdivide_width=5
 disc.subdivide_depth=5
 marks=layer(disc,ink(preload("res://world/order.gdshader"),2))
 var strip:=PlaneMesh.new()
 strip.size=Vector2.ONE
 strip.subdivide_width=63
 ways=layer(strip,ink(preload("res://world/trail.gdshader"),2))
 await world.breathe()
 var cloth:=StandardMaterial3D.new()
 cloth.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 cloth.cull_mode=BaseMaterial3D.CULL_DISABLED
 cloth.disable_fog=true
 cloth.albedo_color=Color(.5,2.2,.45).linear_to_srgb()
 flags=layer(flag(),cloth)
 var tile:=PlaneMesh.new()
 tile.size=Vector2.ONE
 cells=layer(tile,ink(preload("res://world/plot.gdshader"),1))
 overlay.shader=preload("res://world/ghost.gdshader")
 ghosts=layer(null,null)
 ghosts.material_overlay=overlay

func ground_changed()->void:
 for node in [rings,reach,marks,ways,cells]:node.material_override.set_shader_parameter("span",float(world.height_side))
 orders.clear()
 held=[]
 claimed=""
 glow=0.
 hover=0
 alerts.clear()
 quiet.clear()

static func row(to:PackedFloat32Array,p:Vector3,custom:Array)->void:
 to.append_array([0.,0.,0.,p.x,0.,1.,0.,p.y,0.,0.,1.,p.z])
 to.append_array(custom)

# A new step, a click or a new body under the pointer.
func lay()->void:
 dirty=false
 if world.hide_marks:
  for node in [rings,reach,bars,works,bolts,ways,flags]:node.hide()
  return
 world.upload(rings,world.sim.rings(hover))
 towns(world.sim.chosen())

func update()->void:
 for b in world.current.sites:
  if not b.own or not b.fresh:continue
  var cell:=Vector2i((Vector2(b.x,b.z)/20.).floor())
  if world.current.step-quiet.get(cell,-999)<160:continue
  quiet[cell]=world.current.step
  alerts.append([Vector2(b.x,b.z),world.current.step])
  if alerts.size()>16:alerts.pop_front()
 lay()
 if not world.hide_marks:world.upload(bars,world.sim.bars(bar_mode))

func towns(chosen:PackedInt32Array)->void:
 var state:Dictionary=world.current
 var life:=PackedFloat32Array()
 var spans:=PackedFloat32Array()
 var lines:=PackedFloat32Array()
 var poles:=PackedFloat32Array()
 var dark:=PackedFloat32Array()
 for b in state.sites:
  var d:Dictionary=world.rules.buildings[b.k] if not b.tier else world.rules.designs[b.k][b.tier-1]
  if b.mech!=null and b.own and not b.mech.run and b.progress>=1.:row(dark,Vector3(b.x,b.y+d.height+1.3,b.z),
   [float(b.mech.off),0.,0.,0.])
  var marked:bool=int(b.id)==chosen[2] or chosen.find(int(b.id),3)>=0
  var up:bool=b.progress>=1.
  var hurt:bool=b.hp<b.max and (b.fresh or not up or b.repair)
  if marked or hurt:
   var w:float=minf(3.,.8+d.width*.45)
   var top:float=d.height+.6
   var at:=Vector3(b.x,b.y,b.z)
   row(life,at,[clampf(b.hp/b.max,0.,1.),w,0.,top])
   var work:float=-1. if up else b.progress
   if up and b.own:
    for j in state.tech.jobs:
     if j.site==b.id:work=(state.step-j.begin)/maxf(1.,j.end-j.begin)
   if work>=0.:row(life,at,[clampf(work,0.,1.),w,3.,top-.22])
  if not marked or not b.own or not up:continue
  var far:=span_of(d)
  if far>0.:row(spans,Vector3(b.x,b.y,b.z),[far,far,5.,0.])
  if b.rally!=null and (not d.train.is_empty() or int(b.k) in Ids.halls):
   var to:=Vector2(b.rally[0],b.rally[1])
   way(lines,Vector2(b.x,b.z),to,1.)
   row(poles,Vector3(to.x,world.elevation(to),to.y),[0.,0.,0.,0.])
 for t in state.orders.trails:
  for i in range(0,t.size()-2,2):way(lines,Vector2(t[i],t[i+1]),Vector2(t[i+2],t[i+3]),0.)
 if not held.is_empty() and plan.plots.size()>0:
  var d:Dictionary=world.rules.buildings[held[0]]
  var far:=span_of(d)
  var p:=Vector2(plan.plots[0],plan.plots[1])
  if far>0.:row(spans,Vector3(p.x,0.,p.y),[far,far,5.,0.])
 world.upload(works,life)
 world.upload(bolts,dark)
 world.upload(reach,spans)
 world.upload(ways,lines)
 world.upload(flags,poles)

func span_of(d:Dictionary)->float:
 if d.damage>0. and d.range>0.:return d.range
 return d.saw[0] if d.uid=="core:saw" else 0.

func way(to:PackedFloat32Array,a:Vector2,b:Vector2,rally:float)->void:
 var d:=b-a
 to.append_array([d.x,0.,0.,a.x,0.,1.,0.,0.,d.y,0.,1.,a.y,rally,0.,0.,0.])

func order(p:Vector2,hostile:bool)->void:
 orders.append([p,hostile,Time.get_ticks_msec()])
 if orders.size()>4:orders.pop_front()

# The building in hand from the press to the pointer. Asked again only when the place or the purse has changed.
func hold(k:int,from:Vector2,to:Vector2,vertical:bool,draft:=false)->void:
 if k<0:
  if held.is_empty():return
  held=[]
  ghosts.hide()
  cells.hide()
  dirty=true
  return
 held=[k,from,to,vertical,draft]
 plan=world.sim.judge(k,from,to,vertical,draft)
 dirty=true
 var d:Dictionary=world.rules.buildings[k]
 var art:Array=world.plan(k,overlay)
 var body:=PackedFloat32Array()
 var floor_rows:=PackedFloat32Array()
 var list:PackedFloat32Array=plan.plots
 for i in range(0,list.size(),4):
  var p:=Vector2(list[i],list[i+1])
  var turned:bool=list[i+3]>0. and d.width!=d.depth
  var s:float=art[3]
  var y:float=world.elevation(p)+.02
  if art[2]==null:
   var a:float=-PI*.5 if d.model.begins_with("mech-") else world.sim.facing(p)
   body.append_array([cos(a),0.,sin(a),p.x,0.,1.,0.,y,-sin(a),0.,cos(a),p.y])
  elif turned:body.append_array([0.,0.,s,p.x,0.,s,0.,y,-s,0.,0.,p.y])
  else:body.append_array([s,0.,0.,p.x,0.,s,0.,y,0.,0.,s,p.y])
  body.append_array([list[i+2],0.,0.,0.])
  var size:=Vector2(d.depth,d.width) if turned else Vector2(d.width,d.depth)
  for x in int(size.x):
   for z in int(size.y):row(floor_rows,Vector3(p.x-size.x*.5+.5+x,0.,p.y-size.y*.5+.5+z),[list[i+2],0.,0.,0.])
 ghosts.multimesh.mesh=art[0]
 ghosts.material_overlay=null if art[2]==overlay else overlay
 ghosts.material_override=art[2]
 world.upload(ghosts,body)
 world.upload(cells,floor_rows)

func animate(back:float,delta:float)->void:
 if dirty:lay()
 for node in [rings,bars]:node.material_override.set_shader_parameter("backtime",back)
 works.material_override.set_shader_parameter("backtime",back)
 var now:=Time.get_ticks_msec()
 if not orders.is_empty():
  orders=orders.filter(func(o):return now-o[2]<LIFE*1000.)
  var list:=PackedFloat32Array()
  for o in orders:row(list,Vector3(o[0].x,0.,o[0].y),[(now-o[2])/(LIFE*1000.),float(o[1]),0.,0.])
  world.upload(marks,list)
 if not held.is_empty():
  if ghosts.material_override==overlay:
   var row:Dictionary=world.blueprint(held[0])
   if not world.assets.pending(world,row.paint):
    ghosts.material_override=world.works.forms.skin(row,world.works.source_of(held[0]),false)
    ghosts.material_overlay=overlay
  overlay.set_shader_parameter("clock",now*.001)
  cells.material_override.set_shader_parameter("clock",now*.001)
 territory(delta)

# The player's own land glows while something is being placed.
func territory(delta:float)->void:
 var soil:ShaderMaterial=world.field.land
 if soil==null:return
 var want:=0. if held.is_empty() else 1.
 if want>0.:
  var tag:=""
  for b in world.current.sites:
   if b.own and b.progress>=1.:tag+="%d.%d "%[b.id,b.tier]
  if tag!=claimed:
   claimed=tag
   var img:=Image.create_from_data(world.span,world.span,false,Image.FORMAT_R8,world.sim.realm())
   if claim.get_width()!=world.span:claim.set_image(img)
   else:claim.update(img)
   soil.set_shader_parameter("claim",claim)
 if glow==want:return
 glow=want if absf(glow-want)<.01 else lerpf(glow,want,1.-exp(-delta*8.))
 soil.set_shader_parameter("claim_shown",glow)
