# Assemble building meshes, joints, berths and their moving fittings.
extends Node3D

const Ids=preload("res://identity.gd")
const Forms=preload("res://city/forms.gd")
const House=preload("res://colony/house.gd")
const Settlement=preload("res://world/settlement.gd")
const GUN=Vector3(.86,1.715,-.86)
const TIDE=.012
# Pivot of the throwing arm and the angle it lets go at, plain and burning.
const SLING=[[2.47,.4,1.36],[1.3552,-.3267,.83]]
var world
var forms:=Forms.new()
var sites:={}
var spirit:=preload("res://city/spirit.gd").new()
const Debris=preload("res://city/debris.gd")
var debris:=Debris.new()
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
 await view.breathe()
 add_child(spirit)
 spirit.prepare(view,self)
 await view.breathe()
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
 debris.clear()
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
 ruins.append({"body":body,"stood":body.transform,"age":0.,"deep":rec.top+.3,"b":rec.b,
  "way":float(int(rec.b.id)*2.4),"area":Debris.area(world,rec.b),"model":rec.key,"settled":false})
 sites.erase(id)

# A replacement can arrive in the same snapshot as the loss, before the first rubble is even visible.
func foundation(b:Dictionary)->void:
 if ruins.is_empty() and debris.scraps.is_empty():return
 var rect:=Debris.area(world,b)
 debris.press(rect)
 for i in range(ruins.size()-1,-1,-1):
  if not rect.intersects(ruins[i].area):continue
  ruins[i].body.hide()
  ruins[i].body.queue_free()
  ruins.remove_at(i)

func crumble(dt:float)->void:
 if ruins.is_empty() and debris.scraps.is_empty():return
 for r in ruins:
  r.age+=dt
  var long:float=clampf(r.deep*.32,.7,1.9)
  var u:float=r.age/long
  if u>=.6 and not r.settled:
   r.settled=true
   debris.leave(world,r)
  var axis:=Vector3(cos(r.way),0.,sin(r.way))
  var shake:=Vector3(sin(r.age*61.),0.,cos(r.age*53.))*.035*(1.-minf(u,1.))
  var stood:Transform3D=r.stood
  r.body.transform=Transform3D(Basis(axis,.3*u*u)*stood.basis,stood.origin+shake-Vector3.UP*r.deep*u*u)
  if randf()<dt*26.*(1.-u):spirit.puff(spirit.around(r.b),1.9,1.3,spirit.EARTH,.7)
  if u>=1.:r.body.queue_free()
 ruins=ruins.filter(func(r):return not r.body.is_queued_for_deletion())
 debris.draw(dt)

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
 var rec:={"node":root,"key":key,"k":int(b.k),"tier":int(b.tier),"pieces":[],"top":0.,"shown":-1.,"fade":0.,
  "done":false,"yaw":0.,"fired":-99.,"fresh":true,"lens":[],"wear":-1.,"lost":0.,"spin":0.,"lift":0.,"b":b}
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
 rec.den.lone=true
 rec.node.hide()

func live(rec:Dictionary,t:float)->void:
 var den=rec.den
 var b:Dictionary=rec.b
 den.position=rec.node.position
 den.visible=Vector2(b.x,b.z).distance_squared_to(world.focus)<19600.
 if not den.visible:return
 den.busy=rec.key[0]=="R" or b.making
 den.open=b.open
 if rec.k in Ids.walls or rec.k in Ids.gates:den.rotation.y=rec.node.rotation.y
 if rec.k in Ids.walls:den.corner(rec.get("arm2"))
 var loss:=snappedf(1.-b.hp/b.max,.05)
 if loss!=rec.get("loss",0.):
  rec.loss=loss
  den.wear(loss)
 # Each stands at its own point of the common motion, and its shots are told in that time.
 var ahead:float=b.id*.37
 if den.row.has("shot") and b.aim!=null and rec.fired>rec.get("loosed",-99.):
  rec.loosed=rec.fired
  den.loose(rec.fired+ahead,Vector2(b.x+b.aim[0],b.z+b.aim[1]))
 den.animate(t+ahead)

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
