# Bodies and inscriptions have independent visibility, e.g. the court hall remains when its treasure is taken.
extends Node3D
const INK=preload("res://frontier/ink.gdshader")
var view
var rows:=[]
var letter:Dictionary
var metals:Array[ShaderMaterial]=[]
var materials:={}
var shapes:={}
var figures:=[]
var masts:=[]
var wheels:=[]
const Yak=preload("res://frontier/yak.gd")
# Which figure, and the beast beside it.
var herd:=[]
var gates:=[]
const VORTEX=preload("res://frontier/vortex.gdshader")
const CASCADE=preload("res://frontier/cascade.gd")
const BASIN=preload("res://frontier/basin.gdshader")
var tides:Array[ShaderMaterial]=[]
# The houses of the arcane court, in the order the simulation library knows them.
const COURT=["arcane-palace","arcane-college","arcane-altar","arcane-mine","arcane-library","arcane-portal"]
# Which figure, which part of it, which house, how hard it works.
var houses:=[]

# Pictures read from the disk between two frames of the loading page.
const PER_TURN=9

func prepare(host,meta:Dictionary)->void:
 await stock(host,host.rules.maps[meta.key].layer.sites)

func stock(host,sites:Array)->void:
 view=host
 rows=sites
 letter=view.rules.frontier.label
 for color in [letter.silver,letter.gold]:
  var ink:=ShaderMaterial.new()
  ink.shader=INK
  ink.set_shader_parameter("metal",Color.hex((int(color)<<8)|255))
  for k in ["base","middle","highlight","side"]:ink.set_shader_parameter(k,letter[k])
  metals.append(ink)
 var skins:={}
 for row in rows:
  for part in row.parts:
   if part.key not in ["brazier",Yak.KEY]:
    for kind in ["","-n","-orm"]:skins[part.key+kind]=true
 var names:=skins.keys()
 for i in range(0,names.size(),PER_TURN):
  view.prefetch(names.slice(i,i+PER_TURN))
  await view.breathe()
 for row in rows:
  build(row)
  await view.breathe()

func form(key:String)->Mesh:
 if not shapes.has(key):shapes[key]=view.mesh_for(key)
 return shapes[key]

func finish(key:String)->StandardMaterial3D:
 if materials.has(key):return materials[key]
 var m:=StandardMaterial3D.new()
 m.albedo_texture=view.picture(key)
 m.normal_enabled=true
 m.normal_texture=view.picture(key+"-n")
 m.roughness_texture=view.picture(key+"-orm")
 m.roughness_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_GREEN
 m.metallic=.8
 m.metallic_texture=m.roughness_texture
 m.metallic_texture_channel=BaseMaterial3D.TEXTURE_CHANNEL_BLUE
 m.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
 materials[key]=m
 return m

func build(d:Dictionary)->void:
 var node:=Node3D.new()
 add_child(node)
 node.position=Vector3(d.x,view.elevation(Vector2(d.x,d.z)),d.z)
 node.rotation.y=d.get("turn",0.)*PI*.5
 figures.append(node)
 var top:float=d.get("top",0.)
 for part in d.parts:
  if part.key=="brazier":
   var plan:Array=view.plan(13)
   var fire:=MeshInstance3D.new()
   fire.mesh=plan[0]
   fire.material_override=plan[2]
   node.add_child(fire)
  elif part.key==Yak.KEY:
   var yak:=Yak.new()
   node.add_child(yak)
   yak.position=Vector3(part.dx,0.,part.dz)
   yak.raise(view)
   herd.append([figures.size()-1,yak])
  else:assemble(node,part)
 if d.skin in ["beacon","campfire"]:
  var mount:Dictionary=view.rules.frontier.campfire if d.skin=="campfire" else view.rules.frontier.beaconFire
  top=maxf(top,mount.height+letter.flame)
 var title:=MeshInstance3D.new()
 title.mesh=form(d.label)
 title.material_override=metals[0]
 title.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 title.extra_cull_margin=1.
 add_child(title)
 var points:=PackedVector3Array()
 for edge in d.get("profile",[]):points.append(node.position+Vector3(edge[0],edge[1],edge[2]))
 masts.append([title,node.position+Vector3.UP*top,points])
 node.hide()
 title.hide()

func assemble(node:Node3D,d:Dictionary)->void:
 var group:=Node3D.new()
 node.add_child(group)
 group.position=Vector3(d.get("dx",0.),d.get("y",0.),d.get("dz",0.))
 group.rotation.y=d.get("yaw",0.)
 group.scale=Vector3.ONE*d.get("scale",1.)
 var surface:Material=basin(d.key) if d.key=="shrine" else finish(d.key)
 for part in d.pieces:
  var model:=MeshInstance3D.new()
  model.mesh=form(part.name)
  model.material_override=surface
  group.add_child(model)
 if CASCADE.FALLS.has(d.key):tides.append_array(CASCADE.pour(group,d.key,d.get("scale",1.)))
 if d.key in COURT:houses.append([figures.size()-1,group,COURT.find(d.key),0.])
 if d.key in ["ancient-gate","arcane-portal"]:vortex(group,d.key=="arcane-portal")
 if d.key=="mine":
  var cart:=MeshInstance3D.new()
  cart.mesh=form("oreCart")
  cart.material_override=surface
  group.add_child(cart)
  wheels.append([cart,cart.position,Vector3(.18,0.,1.),figures.size()-1])
 elif d.key=="cart":wheels.append([group,group.position,Vector3(0.,0.,.45*group.scale.x),figures.size()-1])

# The holy spring paints its own pool. Ripples and the falling jet live in that surface.
func basin(key:String)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=BASIN
 m.set_shader_parameter("paint",view.picture(key))
 m.set_shader_parameter("bumps",view.picture(key+"-n"))
 m.set_shader_parameter("finish",view.picture(key+"-orm"))
 tides.append(m)
 return m

func vortex(group:Node3D,arcane:bool)->void:
 var mist:=MeshInstance3D.new()
 var plane:=QuadMesh.new()
 plane.size=Vector2(4.7,9.6) if arcane else Vector2(.502,.502)
 mist.mesh=plane
 mist.position=Vector3(0.,6.3,0.) if arcane else Vector3(-.124,.466,0.)
 mist.rotation.y=0. if arcane else PI*.5
 var ink:=ShaderMaterial.new()
 ink.shader=VORTEX
 ink.set_shader_parameter("arcane",arcane)
 mist.material_override=ink
 mist.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 group.add_child(mist)
 gates.append([ink,figures.size()-1])

func paint(state:Dictionary)->void:
 for g in gates:g[0].set_shader_parameter("claimed",state.outposts[g[1]][0]==1)
 for i in rows.size():
  var status:int=state.outposts[i][0]
  var opened:bool=rows[i].kind=="cache" and status==1
  figures[i].visible=status>=0 and (not opened or rows[i].hall)
  var title:MeshInstance3D=masts[i][0]
  title.visible=status>=0 and not opened and not view.hide_marks
  if title.visible:title.material_override=metals[status]

func animate(t:float)->void:
 var cam:Camera3D=view.cam
 var up:=cam.basis.y
 var back:=cam.basis.z
 for g in gates:g[0].set_shader_parameter("clock",t)
 for m in tides:m.set_shader_parameter("clock",t)
 if houses.size():court(t)
 for a in herd:
  if figures[a[0]].visible:a[1].at(t)
 breathe(t)
 for pair in masts:
  var title:MeshInstance3D=pair[0]
  if not title.visible:continue
  var p:Vector3=pair[1]
  var scale_by:=clampf(cam.position.distance_to(p)*letter.distanceScale,letter.minSize,letter.maxSize)
  var depth:=back.dot(cam.position-p)
  if depth<.15:continue
  var head:=up.dot(p-cam.position)
  var extra:=0.
  for pt:Vector3 in pair[2]:
   var h:=up.dot(pt-cam.position)*depth/maxf(.1,back.dot(cam.position-pt))
   extra=maxf(extra,h-head)
  title.basis=cam.basis.scaled(Vector3.ONE*scale_by)
  title.position=p+up*(letter.clearance+scale_by*.5+extra)
 var f:=fmod(t,float(view.rules.income))/float(view.rules.income)
 var delta:=-.67*smoothstep(0.,1.,minf(f/.36,(.94-f)/.38))
 for a in wheels:
  a[0].position=a[1]+a[2]*(delta if a[3]<view.current.outposts.size() and view.current.outposts[a[3]][0]==1 else 0.)

# Hearths, chimneys and motes of every house in sight. A held one works harder.
func breathe(t:float)->void:
 for i in rows.size():
  var node:Node3D=figures[i]
  if not node.visible or not view.homes.known(rows[i].skin):continue
  var p:=node.global_position
  if Vector2(p.x-view.focus.x,p.z-view.focus.y).length_squared()>8100.:continue
  var held:bool=i<view.current.outposts.size() and view.current.outposts[i][0]==1
  view.homes.put(rows[i].skin,p,node.rotation.y,1.,t+i*7.3,1. if held else .72,t)

# The palace hangs in the air and works by itself, any other house for whoever holds it.
func court(t:float)->void:
 var out:=PackedFloat32Array()
 for h in houses:
  var node:Node3D=figures[h[0]]
  var group:Node3D=h[1]
  if h[2]==0:group.position.y=(3.4+.45*sin(t*.5))*group.scale.x
  var p:=group.global_position
  if not node.visible or Vector2(p.x-view.focus.x,p.z-view.focus.y).length_squared()>8100.:continue
  var held:bool=h[0]<view.current.outposts.size() and view.current.outposts[h[0]][0]==1
  h[3]=lerpf(h[3],1. if h[2]==0 else (.45 if held else 0.),.025)
  out.append_array([h[2],p.x,p.y,p.z,node.rotation.y+group.rotation.y,group.scale.x,h[3]])
 view.sim.houses(out)

func pick(p:Vector2)->int:
 var cam:Camera3D=view.cam
 var best:=INF
 var result:=-1
 for i in figures.size():
  if not masts[i][0].visible or cam.is_position_behind(figures[i].position):continue
  var point:Vector2=cam.unproject_position(figures[i].position)
  var head:Vector2=cam.unproject_position(masts[i][0].position)
  var b:Array=rows[i].boxes
  var w:float=b[0].w+.65 if b.size() else 1.6
  if b.size():
   var along:float=view.bearing-figures[i].rotation.y
   w=absf(cos(along))*w+absf(sin(along))*(b[0].h+.65)
  var px:float=absf(cam.unproject_position(figures[i].position+cam.basis.x*w).x-point.x)
  var dx:=absf(p.x-point.x)
  if dx>maxf(10.,px) or p.y<head.y-8. or p.y>point.y+px*.4:continue
  var score:=dx+absf(p.y-(head.y+point.y)*.5)*.4
  if score<best:
   best=score
   result=i
 return result

func _exit_tree()->void:
 if houses.size() and is_instance_valid(view.sim):view.sim.houses(PackedFloat32Array())
