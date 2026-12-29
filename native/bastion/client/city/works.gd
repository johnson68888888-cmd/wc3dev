# Every building on the field. A new one stands as a green outline that fills with stone and timber from the ground up.
extends Node3D
const Ids=preload("res://identity.gd")
const Forms=preload("res://city/forms.gd")
const House=preload("res://colony/house.gd")
const Settlement=preload("res://world/settlement.gd")
const PORT=.74
const GUN=Vector3(.86,1.715,-.86)
const TIDE=.012
# Pivot of the throwing arm and the angle it lets go at, plain and burning.
const SLING=[[2.47,.4,1.36],[1.3552,-.3267,.83]]
var world
var forms:=Forms.new()
var sites:={}
var spirit:=preload("res://city/spirit.gd").new()
var gates:Mesh
var far:=false
var layout:=0
var cells:={}
var berths:=[]
var clock:=0.
var stamped:=0.

func prepare(view)->void:
 world=view
 forms.prepare(view)
 add_child(spirit)
 spirit.prepare(view,self)
 gates=bars()

# Seven bars and two rails, hanging one unit down from the arch.
func bars()->Mesh:
 var st:=SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var box:=BoxMesh.new()
 for j in range(-3,4):
  box.size=Vector3(.082,1.,.11)
  st.append_from(box,0,Transform3D(Basis(),Vector3(j*.225,-.5,0.)))
 for h in [.22,.78]:
  box.size=Vector3(1.58,.066,.14)
  st.append_from(box,0,Transform3D(Basis(),Vector3(0.,-h,0.)))
 var mesh:=st.commit()
 var iron:=StandardMaterial3D.new()
 iron.albedo_color=Color(.2,.21,.23)
 iron.metallic=.8
 iron.roughness=.46
 mesh.surface_set_material(0,iron)
 return mesh

func model_of(b:Dictionary)->String:
 var d:Dictionary=world.rules.buildings[b.k]
 var levels:Array=world.rules.designs[b.k]
 if b.tier and not levels.is_empty():d=levels[mini(int(b.tier),levels.size())-1]
 return d.model if forms.table.has(d.model) else "house"

func source_of(k:int)->String:
 return world.rules.buildings[k].get("texture","")

func clear()->void:
 for id in sites.keys():drop(id)
 for r in ruins:r.body.queue_free()
 ruins.clear()
 berths.clear()
 cells.clear()
 spirit.clear()

func drop(id)->void:
 var rec:Dictionary=sites[id]
 world.halls.release(rec.node)
 if rec.has("den"):rec.den.queue_free()
 if rec.has("berth"):berths.erase(rec.berth)
 rec.node.queue_free()
 sites.erase(id)

# What is destroyed comes down: it leans the way it was weakest and goes under in its own dust.
var ruins:=[]
func fall(id)->void:
 var rec:Dictionary=sites[id]
 world.halls.release(rec.node)
 if rec.has("berth"):berths.erase(rec.berth)
 var body:Node3D=rec.den if rec.has("den") else rec.node
 if rec.has("den"):
  rec.den.burns(false)
  rec.node.queue_free()
 ruins.append({"body":body,"stood":body.transform,"age":0.,"deep":rec.top+.3,"b":rec.b,"way":float(int(rec.b.id)*2.4)})
 sites.erase(id)

func crumble(dt:float)->void:
 for r in ruins:
  r.age+=dt
  var long:float=clampf(r.deep*.32,.7,1.9)
  var u:float=r.age/long
  var axis:=Vector3(cos(r.way),0.,sin(r.way))
  var shake:=Vector3(sin(r.age*61.),0.,cos(r.age*53.))*.035*(1.-minf(u,1.))
  var stood:Transform3D=r.stood
  r.body.transform=Transform3D(Basis(axis,.3*u*u)*stood.basis,stood.origin+shake-Vector3.UP*r.deep*u*u)
  if randf()<dt*26.*(1.-u):spirit.puff(spirit.around(r.b),1.9,1.3,spirit.EARTH,.7)
  if u>=1.:r.body.queue_free()
 ruins=ruins.filter(func(r):return not r.body.is_queued_for_deletion())

# A piece is one mesh in one place, with the height it starts at.
func piece(rec:Dictionary,part:Dictionary,node:MeshInstance3D,parent:Node3D,lift:float)->void:
 node.mesh=part.far if far else part.near
 node.material_override=part.skin
 if parent:parent.add_child(node)
 rec.pieces.append({"node":node,"part":part,"lift":lift,"shell":null})
 rec.top=maxf(rec.top,part.top+lift)

func mover(rec:Dictionary,key:String,at:Vector3)->Node3D:
 var pivot:=Node3D.new()
 pivot.position=at
 rec.node.add_child(pivot)
 for part in forms.form(key,source_of(rec.k)):piece(rec,part,MeshInstance3D.new(),pivot,at.y)
 return pivot

func raise(b:Dictionary,key:String)->Dictionary:
 var root:=MeshInstance3D.new()
 add_child(root)
 var rec:={"node":root,"key":key,"k":int(b.k),"tier":int(b.tier),"pieces":[],"top":0.,"shown":-1.,"fade":0.,"done":false,"yaw":0.,"fired":-99.,"fresh":true,"lens":[],"wear":-1.,"lost":0.,"spin":0.,"lift":0.,"b":b}
 var engine:bool=key.begins_with("catapult")
 var parts:=forms.form(key+"Bed" if engine else key,source_of(b.k))
 piece(rec,parts[0],root,null,0.)
 if key.begins_with("mech-"):
  joint(rec,parts)
  return rec
 for i in range(1,parts.size()):piece(rec,parts[i],MeshInstance3D.new(),root,0.)
 if engine:
  var m:Array=SLING[int(key=="catapult2")]
  rec.frame=mover(rec,key+"Frame",Vector3.ZERO)
  rec.arm=mover(rec,key+"Arm",Vector3(0.,m[0],m[1]))
  if key=="catapult2":rec.load=mover(rec,key+"Load",Vector3(0.,m[0],m[1]))
  else:
   rec.bare=mover(rec,forms.emptied(key+"Arm"),Vector3(0.,m[0],m[1]))
   rec.bare.visible=false
 elif key.begins_with("ballista"):rec.top_part=mover(rec,"ballistaTop",Vector3(0.,.48 if key=="ballista2" else 0.,0.))
 elif key=="dock3":rec.gun=mover(rec,"gun",GUN)
 elif parts[0].row.has("spire"):
  rec.spire=true
  if parts[0].row.spire.has("loose"):
   var loose:String=parts[0].row.spire.loose
   rec.seat=forms.seat(forms.table[loose][0])
   rec.loose=mover(rec,loose,rec.seat)
 return rec

# A machine stands with its nose along +x in its own axes, sunk a little, every part on the one that carries it.
func joint(rec:Dictionary,parts:Array)->void:
 rec.lost=.04
 rec.joints=[rec.node]
 var hung:Array=forms.hung(rec.key)
 for i in range(1,parts.size()):
  var node:=MeshInstance3D.new()
  node.rotation_order=EULER_ORDER_XYZ
  node.position=hung[i].at
  node.rotation=hung[i].turn
  piece(rec,parts[i],node,rec.joints[hung[i].up],parts[i].row.pivot[1])
  rec.joints.append(node)
 rec.hung=hung

func fittings(rec:Dictionary,b:Dictionary)->void:
 match rec.key.rstrip("123"):
  "saw":rec.blade=mover(rec,"blade",Vector3(-.09,.415,.35))
  "barracks":rec.door=mover(rec,"portcullis",Vector3.ZERO)
  "gate":
   rec.bars=MeshInstance3D.new()
   rec.bars.mesh=gates
   rec.bars.position.y=1.59
   rec.bars.scale.y=1.59
   rec.node.add_child(rec.bars)
  "dock":
   var at:=berth(b)
   if at.is_empty():return
   rec.berth=at
   berths.append(at)
   rec.boat=mover(rec,"skiff",Vector3.ZERO)
   rec.boat.top_level=true

func afloat(x:float,z:float)->bool:
 return world.elevation(Vector2(x,z))<TIDE-.19

# The nearest stretch of water long enough for the hull, laid along the bank. A narrow creek may have none.
func berth(b:Dictionary)->Array:
 if world.active_land<0:return []
 var best:=99.
 var found:=[]
 for i in range(-7,8):
  for j in range(-7,8):
   var r:=i*i+j*j
   if r>=best or r<7:continue
   var p:=Vector2(floorf(b.x)+.5+i,floorf(b.z)+.5+j)
   var side:=absi(i)>absi(j)
   var clear:=true
   for d in [-1.08,0.,1.08]:
    for w in [-.42,.42]:clear=clear and afloat(p.x+(w if side else d),p.y+(d if side else w))
   for other in berths:clear=clear and Vector2(other[0],other[1]).distance_squared_to(p)>=6.25
   if clear:
    best=r
    found=[p.x,p.y,PI*.5 if side else 0.]
 return found

# A finished building of the horde works: it beats, glows and smokes as it does in the laboratory.
func inhabit(rec:Dictionary)->void:
 rec.den=House.new()
 add_child(rec.den)
 rec.den.raise(world,rec.key,Vector2(rec.b.x,rec.b.z))
 rec.node.hide()

func live(rec:Dictionary,t:float)->void:
 var den=rec.den
 var b:Dictionary=rec.b
 den.position=rec.node.position
 den.visible=Vector2(b.x,b.z).distance_squared_to(world.focus)<19600.
 if not den.visible:return
 den.busy=rec.key[0]=="R" or b.train>0. or not b.queue.is_empty()
 var loss:=snappedf(1.-b.hp/b.max,.05)
 if loss!=rec.get("loss",0.):
  rec.loss=loss
  den.wear(loss)
 den.animate(t+b.id*.37)

func shell(rec:Dictionary)->void:
 for p in rec.pieces:
  var veil:=MeshInstance3D.new()
  veil.mesh=p.part.far
  veil.material_override=forms.glass
  veil.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  p.node.add_child(veil)
  p.node.material_override=forms.skin(p.part.row,p.part.source,true)
  p.shell=veil

func finished(rec:Dictionary)->void:
 for p in rec.pieces:
  p.node.material_override=p.part.skin
  if p.shell:p.shell.queue_free()
  p.shell=null

func update(list:Array)->void:
 stamped=world.current.step*.05
 far=world.zoom>world.PLAIN
 var live:={}
 var motion:={}
 for a in world.current.get("chapter",{}).get("rising",[]):
  motion[a[0]]=a[1]
  if a[2] and sites.has(a[0]):
   live[a[0]]=true
   var old:Dictionary=sites[a[0]]
   old.node.position.y=old.b.y-a[1]
 var stamp:=list.size()
 var hushed:bool=sites.is_empty()
 for b in list:
  live[b.id]=true
  stamp=hash([stamp,b.id])
  var key:=model_of(b)
  var rec:Dictionary=sites.get(b.id,{})
  if not hushed:Settlement.change(world.scape,b,{} if rec.is_empty() else rec.b)
  var before:=0
  if not rec.is_empty() and rec.key!=key:
   before=1
   drop(b.id)
   rec={}
  if rec.is_empty():
   rec=raise(b,key)
   sites[b.id]=rec
   if before:spirit.improved(b,rec.top)
   elif not hushed and b.progress<.15:spirit.laid(b)
   rec.fresh=hushed or before>0 or b.progress>=1.
  elif b.hp<rec.b.hp and rec.done:spirit.struck(b,rec.b.hp-b.hp,rec.top)
  rec.b=b
  place(rec,b)
  if motion.has(b.id):rec.node.position.y-=motion[b.id]
 for id in sites.keys():
  if live.has(id):continue
  var gone:Dictionary=sites[id].b
  if world.scape.step>=0 and (gone.ally or gone.fresh):Settlement.work(world.scape,gone,"fall","heavy")
  spirit.gone(sites[id])
  if gone.fresh and gone.hp<gone.max*.5 and sites[id].done:fall(id)
  else:drop(id)
 if stamp!=layout:
  layout=stamp
  join(list)
 spirit.gather()

func place(rec:Dictionary,b:Dictionary)->void:
 if not rec.done:
  if b.progress<1.:
   if not rec.pieces[0].shell:shell(rec)
  elif rec.fresh:settle(rec,b)
 if b.aim!=null:
  rec.goal=atan2(b.aim[0],b.aim[1])
  if b.aim[2]*.05>rec.fired:rec.fired=b.aim[2]*.05
 var f:float=b.hp/b.max if rec.done else 1.
 if rec.k in Ids.walls:rec.lost=.23 if f<.35 else (.072 if f<.65 else 0.)
 var wear:=1.-f if rec.k in Ids.walls or rec.key=="gate" else 0.
 if absf(wear-rec.wear)>.01:
  rec.wear=wear
  for p in rec.pieces:p.node.set_instance_shader_parameter("worn",wear)
 rec.node.position=Vector3(b.x,b.y-rec.lost,b.z)
 if not rec.k in Ids.walls:rec.node.rotation.y=-PI*.5 if rec.has("joints") else (b.front if b.front!=null else (PI*.5 if b.vertical else 0.))
 if rec.done and rec.k in Ids.halls:world.halls.attach(rec.node,forms.form(rec.key,source_of(rec.k))[0].skin,b)

func settle(rec:Dictionary,b:Dictionary)->void:
 rec.done=true
 rec.shown=1.
 finished(rec)
 fittings(rec,b)
 if House.knows(world,rec.key):inhabit(rec)
 spirit.stale=true

# Walls turn towards their neighbours. A corner or a crossing adds the second arm.
func join(list:Array)->void:
 var town:={}
 for b in list:
  if b.k in Ids.walls:town[Vector2i(floori(b.x),floori(b.z))]=true
  elif b.k==Ids.site("gate"):
   for j in range(-1,2):town[Vector2i(floori(b.x)+(0 if b.vertical else j),floori(b.z)+(j if b.vertical else 0))]=true
 for b in list:
  if not b.k in Ids.walls:continue
  var rec:Dictionary=sites[b.id]
  var c:=Vector2i(floori(b.x),floori(b.z))
  var along:bool=town.has(c+Vector2i.LEFT) or town.has(c+Vector2i.RIGHT)
  var up:bool=town.has(c+Vector2i.UP)
  var down:bool=town.has(c+Vector2i.DOWN)
  var alone:bool=not along and not up and not down
  rec.node.rotation.y=PI*.5 if (not along and (up or down)) or (alone and b.vertical) else 0.
  var corner:bool=along and (up or down)
  if rec.has("arm2") and not corner:
   rec.arm2.queue_free()
   rec.erase("arm2")
  if not corner:continue
  if not rec.has("arm2"):
   rec.arm2=MeshInstance3D.new()
   rec.arm2.mesh=rec.node.mesh
   rec.arm2.rotation.y=PI*.5
   rec.node.add_child(rec.arm2)
  rec.arm2.material_override=rec.pieces[0].part.skin
  rec.arm2.visible=rec.done
  rec.arm2.position.z=0. if up and down else (-.2 if up else .2)
  rec.arm2.scale=Vector3(1.,1.,1.) if up and down else Vector3(.6,1.,1.)

func level(now:bool)->void:
 far=now
 for rec in sites.values():
  for p in rec.pieces:p.node.mesh=p.part.far if far else p.part.near

func rise(rec:Dictionary,dt:float)->void:
 var goal:float=rec.b.progress
 rec.shown=goal if rec.shown<0. else move_toward(rec.shown,goal,dt*maxf(.06,(goal-rec.shown)*7.))
 var cut:float=rec.shown*(rec.top+.08)
 for p in rec.pieces:
  p.node.set_instance_shader_parameter("cut",cut-p.lift)
  p.shell.set_instance_shader_parameter("cut",cut-p.lift)
  p.shell.set_instance_shader_parameter("top",rec.top-p.lift)
 if rec.shown>=.999 and goal>=1.:
  settle(rec,rec.b)
  if rec.has("arm2"):rec.arm2.show()
  place(rec,rec.b)
  spirit.stood(rec)

# Two lairs are broken open from inside. For each: the site, the scale of its model, how far before the centre of the
# building the model has its middle, and the holes with the second of the birth at which each is there: half its width,
# sill, head and depth in metres of the model.
const BROKEN={0:["core:calamityCitadel",.42,.928,[[.38,3.66,.2,11.9,12.4],[2.6,8.,.2,15.8,12.4]]],
 4:["core:calamityFurnace",.42,-.188,[[1.72,6.6,5.,17.5,9.5]]]}
func breaches(t:float)->void:
 for a in world.current.get("war",{}).get("actors",[]):
  if not BROKEN.has(int(a.form)):continue
  var way:Array=BROKEN[int(a.form)]
  var clip:Dictionary=world.rules.war.forms[a.form].clips[a.clip]
  var age:float=t-a.start*.05 if clip.key=="Birth" else 99.
  var hole:=Vector4.ZERO
  for h in way[3]:
   if age>=h[0]:hole=Vector4(h[1]*way[1],h[2]*way[1],h[3]*way[1],way[2]+h[4]*way[1])
  var rec:Dictionary=nearest(way[0],Vector2(a.p[0],a.p[1]))
  if rec.is_empty() or not rec.done or rec.get("hole",Vector4.ZERO)==hole:continue
  rec.hole=hole
  for p in rec.pieces:
   p.node.material_override=forms.broken(p.part.row,p.part.source)
   p.node.set_instance_shader_parameter("breach",hole)
  dim(rec,hole)

# Behind the hole lies a hall without a light.
func dim(rec:Dictionary,hole:Vector4)->void:
 if not rec.has("hall"):
  rec.hall=MeshInstance3D.new()
  rec.hall.mesh=QuadMesh.new()
  var ink:=StandardMaterial3D.new()
  ink.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
  ink.albedo_color=Color(.012,.01,.009)
  rec.hall.material_override=ink
  rec.hall.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  rec.node.add_child(rec.hall)
 rec.hall.visible=hole.x>0.
 rec.hall.mesh.size=Vector2(hole.x*2.+1.2,hole.z-hole.y+1.2)
 rec.hall.position=Vector3(0.,(hole.y+hole.z)*.5,hole.w-.3)

func nearest(uid:String,p:Vector2)->Dictionary:
 var best:=1600.
 var found:={}
 for rec in sites.values():
  var d:float=Vector2(rec.b.x,rec.b.z).distance_squared_to(p)
  if d<best and world.rules.buildings[rec.k].uid==uid:
   best=d
   found=rec
 return found

func animate(t:float,dt:float)->void:
 breaches(t)
 var gone:=clampf(t-clock,0.,.2)
 clock=t
 if (world.zoom>world.PLAIN)!=far:level(not far)
 var dials:PackedFloat32Array=world.sim.spires()
 for j in range(0,dials.size(),4):glow(sites.get(dials[j],{}),dials[j+1],dials[j+2],dials[j+3],t)
 work(world.sim.dials())
 for rec in sites.values():
  if not rec.done:rise(rec,dt)
  elif rec.has("den"):live(rec,t)
  elif rec.has("goal"):aim(rec,t,gone)
  if rec.has("blade") and rec.b.trees>0:
   rec.spin=fposmod(rec.spin+gone*4.65,TAU)
   rec.blade.rotation.z=-rec.spin
  elif rec.has("door"):
   var want:=smoothstep(.72,.97,rec.b.train) if not rec.b.queue.is_empty() else 0.
   rec.lift=maxf(want,rec.lift-gone*1.5)
   rec.door.position.y=rec.lift*1.09
  elif rec.has("bars"):
   rec.lift=move_toward(rec.lift,1. if rec.b.open else 0.,gone*4.)
   rec.bars.scale.y=1.59-1.53*rec.lift
  elif rec.has("boat"):sway(rec,t)
 crumble(0. if world.current.get("paused",false) else minf(dt,.05))
 spirit.animate(t,dt)

# The stones of a tower burn as its spell gathers. The lance turns to its foe and tips its barrel, the spring's crystal
# floats.
func glow(rec:Dictionary,power:float,turn:float,bow:float,t:float)->void:
 if rec.is_empty() or not rec.has("spire"):return
 for p in rec.pieces:p.node.set_instance_shader_parameter("power",power)
 if not rec.has("loose"):return
 if rec.key=="spire-T05":
  rec.loose.rotation.y=turn
  for p in rec.pieces:p.node.set_instance_shader_parameter("bow",bow)
 else:rec.loose.position=rec.seat+Vector3.UP*.063*sin(t*1.3)

# Number, parts, light and hidden parts of every machine at work, then turn and shift of each part (deeds/show/forge/yard.rs).
func work(row:PackedFloat32Array)->void:
 var j:=0
 while j<row.size():
  var rec:Dictionary=sites.get(row[j],{})
  var n:=int(row[j+1])
  if rec.has("joints") and rec.done and rec.joints.size()==n:
   for p in rec.pieces:p.node.set_instance_shader_parameter("power",row[j+2])
   for i in range(1,n):
    var at:=j+4+i*6
    var node:Node3D=rec.joints[i]
    node.rotation=Vector3(row[at],row[at+1],row[at+2])
    node.position=rec.hung[i].at+Vector3(row[at+3],row[at+4],row[at+5])
    node.visible=not int(row[j+3])&(1<<i)
  j+=4+n*6

func sway(rec:Dictionary,_t:float)->void:
 var at:Array=rec.berth
 var s:float=Time.get_ticks_msec()*.00184+at[0]*.36+at[1]*.29
 rec.boat.rotation=Vector3(.046*sin(s),at[2]+.019*cos(s*.58),.03*cos(s*.93))
 rec.boat.position=Vector3(at[0],TIDE-.055+.021*sin(s),at[1])

func aim(rec:Dictionary,t:float,gone:float)->void:
 var since:float=t-rec.fired
 var home:float=rec.node.rotation.y
 rec.yaw=rec.goal if since<.12 else lerp_angle(rec.yaw,rec.goal,1.-exp(-gone*12.))
 var turn:float=rec.yaw-home
 if rec.has("frame"):
  var m:Array=SLING[int(rec.key=="catapult2")]
  rec.frame.rotation.y=turn
  var due:float=rec.b.cool*.05-(t-stamped)
  var swing:float
  if due>0. and due<.24 and since<9.:swing=-.16+(m[2]+.16)*pow(1.-due/.24,2.)
  else:
   var calm:=clampf((since-.14)/1.1,0.,1.)
   swing=m[2]*(1.-calm*calm*(3.-2.*calm))+.19*sin(since*21.)*exp(-since*7.)
  var axes:=Basis(Vector3.UP,turn)
  var pose:=Transform3D(axes*Basis(Vector3.RIGHT,swing),axes*Vector3(0.,m[0],m[1]))
  rec.arm.transform=pose
  if rec.has("bare"):
   rec.bare.transform=pose
   rec.bare.visible=since>=0. and since<1.21
   rec.arm.visible=not rec.bare.visible
  if rec.has("load"):
   rec.load.transform=pose
   rec.load.visible=since>1.21
 elif rec.has("top_part"):
  rec.top_part.rotation.y=turn
  rec.top_part.position.y=(.48 if rec.key=="ballista2" else 0.)-.05*maxf(0.,1.-since*3.)
  spirit.follow(rec)
 elif rec.has("gun"):
  rec.gun.rotation.y=turn
  var back:=.047*maxf(0.,1.-since*3.)*minf(1.,since*20.)
  rec.gun.position=GUN-Vector3(sin(turn),0.,cos(turn))*back
