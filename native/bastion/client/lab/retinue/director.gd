# Rehearsal-only casting actor. A hero can provide its own grips, positions and blade history to the same cast.
extends "res://skills/retinue/craft.gd"
const Sword=preload("res://skills/retinue/duel.gd")
const Stars=preload("res://skills/retinue/astral.gd")
const Morph=preload("res://skills/retinue/avatars.gd")
const Edge=preload("res://skills/edge_track.gd")
const Mark=preload("res://skills/inlay.gd")
const ATTACKS=["stillness","flashstep"]
const GESTURES={"torrent":"tempest","rampart":"aegis","singularity":"gravity","avatar":"avatar","grapple":"grapple",
 "incarnate":"command","exchange":"salute","ordnance":"command","sovereign":"gate","kitsune":"bloom",
 "coil":"briar","ark":"salute","beacon":"seraph","swift":"salute","cavalry":"command","howdah":"command",
 "bastion":"command","hunt":"salute"}
var receivers:=preload("res://lab/retinue/receivers.gd").new()
var marks:=PackedVector3Array()
var trace:=PackedVector3Array()
var corrections:Array[Quaternion]=[]
var hand:=Vector3.INF
var end:=Vector3.INF

func select(v)->void:
 v.bank.equip(v.key)
 v.roles.acts.marks.clear()
 trace.clear()
 corrections.clear()
 for pair in v.actor:
  pair[0].material_override.set_shader_parameter("poses",v.roles.acts.atlas if v.key in ATTACKS else v.special)
  for mesh in pair:mesh.hide()
 for mesh in v.targets:mesh.hide()
 for mesh in v.roles.allies:mesh.hide()
 marks=receivers.targets(v)

func draw(v,t:float,seconds:float)->void:
 if v.key in ATTACKS:blade(v,t)
 else:invoke(v,t)
 receivers.draw(v,marks,t,hand)
 v.bank.cast(v.key,v.origin,v.goal,v.row.radius,seconds,137,v.hue,-1.,hand,end,marks,"",PackedVector3Array(),trace)

func bare(v,t:float)->Transform3D:
 var p:Vector3=v.origin
 var q:Vector3=v.goal
 var dir:=Motion.direction(p,q)
 var actor:=p
 var moment:=t
 match v.key:
  "avatar":actor=p.lerp(q-dir*.722-dir.cross(UP)*.019,smoothstep(-.349,-.029,t))
  "grapple":actor=Sword.reach(p,q,t)
  "exchange":
   actor=Stars.swap(p,q,t,-1.)
   dir=dir.rotated(UP,TAU*smoothstep(-.191,.213,t))
  "incarnate":
   actor=Morph.pounce(p,q,t,v.row.radius)
   moment=t+.841
  "singularity":moment=t+1.221
  "torrent":moment=t+.205
  "rampart":moment=t+.462
  "ordnance":moment=t+.826
  _:
   if v.row.section=="summons":moment=t+v.row.hit-.887
 if v.key!="exchange":actor=v.bank.on_ground(actor)
 if v.key=="grapple":actor+=UP*.247*window(t,-.637,-.339,-.234,-.032)
 var xf:=face(actor,dir,1.)
 var name:String=GESTURES[v.key]
 var clip:Dictionary=v.moves[name]
 if moment>clip.end and v.moves.has(name+"Rest"):clip=v.moves[name+"Rest"]
 var phase:=clampf(inverse_lerp(clip.start,clip.end,moment),.0,1.)
 var pose:float=clip.offset+phase*(clip.frames-1.)
 var body:MeshInstance3D=v.actor[0][0]
 v.roles.present(body,pose,Vector3.ONE*1.312)
 hand=xf*v.roles.at(v.hands,pose)
 end=xf*v.roles.at(v.roles.palm,pose)
 return xf

func invoke(v,t:float)->void:
 var body:MeshInstance3D=v.actor[0][0]
 body.visible=true
 body.transform=bare(v,t)
 if v.key=="incarnate":
  var melt:=window(t,-1.133,-.762,.94,1.58)
  body.visible=melt<.999
  Mark.paint(body,3,t,melt,1.)
 if v.key=="exchange":
  var vanish:=window(t,-.252,-.139,-.059,.123)
  Mark.paint(body,4,t,vanish,vanish)
  body.visible=vanish<.921

# Fit the wrist once at each impact. A live shortest rotation to a passing target can reverse by 180 degrees.
func cutter(v,t:float)->Array:
 var timed:bool=v.key=="stillness"
 var age:=Sword.still(t) if timed else t
 var slot:=0
 if not timed:
  for j in 3:
   if age>.5*(beat(v.row,j)+beat(v.row,j+1)):slot=j+1
 var offset:=age-beat(v.row,slot)
 var sample:=sword_pose(v,age,timed)
 var envelope:=.087 if timed else .064
 if absf(offset)>=envelope:return sample
 while corrections.size()<=slot:
  var j:=corrections.size()
  var target:Vector3=marks[0 if timed else [0,1,2,1][j]]
  var steel:Transform3D=sword_pose(v,beat(v.row,j),timed)[2]
  var palm:Vector3=steel*v.roles.acts.pivot
  var point:Vector3=steel*v.points[-1]
  corrections.append(Quaternion((point-palm).normalized(),(target-palm).normalized()))
 var blade_xf:Transform3D=sample[2]
 var grip:Vector3=blade_xf*v.roles.acts.pivot
 var k:=1.-smoothstep(.0,envelope,absf(offset))
 var turn:=Basis(Quaternion.IDENTITY.slerp(corrections[slot],k))
 var edge:=turn*blade_xf.basis
 if timed and offset>.0:
  var from_xf:Transform3D=sword_pose(v,.0,timed)[2]
  var leave:Transform3D=sword_pose(v,envelope,timed)[2]
  var frozen:=Basis(corrections[0])*from_xf.basis
  edge=frozen.slerp(leave.basis,smoothstep(.0,envelope,offset))
 sample[2]=Transform3D(edge,grip-edge*v.roles.acts.pivot)
 return sample

func sword_pose(v,age:float,timed:bool)->Array:
 var place:Vector3
 var direction:=Motion.direction(v.origin,v.goal)
 var phase:float
 if timed:
  place=Sword.blink(v.origin,v.goal,age+Book.ROWS.stillness.after[0] if age>.0 else age)
  var final:float=Book.ROWS.mirage.after[-1]
  phase=final+age*1.39-.043*(1.-smoothstep(.0,.093,absf(age)))
 else:
  var path_points:=Sword.nodes(v.origin,v.goal,marks)
  place=Sword.flash_position(path_points,age)
  direction=Sword.flash_heading(path_points,age)
  phase=Sword.chain_pose(age)
 var pose:float=v.roles.acts.pose("mirage",phase)
 var xf:=face(v.bank.on_ground(place),direction,1.)
 return [pose,xf,v.roles.acts.blade(v,"mirage",pose,xf)]

func blade(v,t:float)->void:
 for pair in v.actor.slice(1):
  for mesh in pair:mesh.hide()
 var now:=cutter(v,t)
 var frozen:bool=v.key=="stillness"
 var age:=Sword.still(t) if frozen else t
 var light:=exp(-absf(age)*6.) if frozen else window(t,-.104,-.019,.531,.684)
 var tint:=Vector3.ONE*(1.391+light*1.43)
 for i in 2:
  var piece:MeshInstance3D=v.actor[0][i]
  piece.show()
  piece.transform=now[i+1]
  v.roles.present(piece,v.grips.size()-1. if i else now[0],tint)
  piece.material_override.set_shader_parameter("glow_power",1.34+light*2.61)
 var xf:Transform3D=now[2]
 hand=xf*v.roles.acts.pivot
 end=xf*v.points[-1]
 trace.clear()
 if age<-.174 or age>.811:return
 for j in Edge.FRAMES:
  var time:=age-(j+1)*Edge.STEP
  if frozen and time>.0:time+=Book.ROWS.stillness.after[0]
  var steel:Transform3D=cutter(v,time)[2]
  trace.append(steel*v.roles.acts.pivot)
  trace.append(steel*v.points[-1])
  if j in [2,5]:afterimage(v,1 if j==2 else 2,time,light)

func afterimage(v,i:int,t:float,k:float)->void:
 var sample:=cutter(v,t)
 for j in 2:
  var mesh:MeshInstance3D=v.actor[i][j]
  mesh.visible=k>.015
  mesh.transform=sample[j+1]
  var mat:ShaderMaterial=mesh.material_override
  mat.set_shader_parameter("pose",v.grips.size()-1. if j else sample[0])
  mat.set_shader_parameter("energy",k*.341/i)
  mat.set_shader_parameter("age",t)
  mat.set_shader_parameter("hue",Vector3(.215,1.053,1.72))
