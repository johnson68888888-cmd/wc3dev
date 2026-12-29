# Second motion atlas. Resolve the blade around the wrist and keep the release sockets through an arbitrary seek.
extends RefCounted
const Arts=preload("res://skills/arts.gd")
const Rewind=preload("res://skills/rewind.gd")
const Mirage=preload("res://skills/mirage.gd")
const Mark=preload("res://skills/inlay.gd")
const Salvo=preload("res://skills/salvo.gd")
const Edge=preload("res://skills/edge_track.gd")
const UP=Vector3.UP
const PRIME={"mirage":[-.164,.02,.627],"glaive":[.122],"riposte":[.079,.94,1.723],"brand":[.31,1.25],
 "miasma":[-.21,.387],"salvo":[-.163,.33],"banner":[.923],"rewind":[.467],"phoenix":[.987,3.61]}
var atlas:ImageTexture
var palm:=PackedVector3Array()
var hands:=PackedVector3Array()
var cuts:Array[Quaternion]=[]
var pivot:Vector3
var clips:Dictionary
var guard:MeshInstance3D
var marks:=PackedVector3Array()
var releases:=PackedVector3Array()
var path:=PackedVector3Array()
var foes:=preload("res://lab/skill_hits.gd").new()

func setup(view)->void:
 var info:Dictionary=view.world.read_json("skill-arts")
 var data:=FileAccess.get_file_as_bytes(view.world.folder+"skill-arts.vat")
 var im:=Image.create_from_data(int(info.width),int(info.rows*info.poses),false,Image.FORMAT_RGBAH,data)
 atlas=ImageTexture.create_from_image(im)
 clips=info.table
 for p in info.sockets:hands.append(Vector3(p[0],p[1],p[2]))
 for p in info.palms:palm.append(Vector3(p[0],p[1],p[2]))
 for r in info.cuts:cuts.append(Quaternion(r[0],r[1],r[2],r[3]).normalized())
 pivot=Vector3(info.pivot[0],info.pivot[1],info.pivot[2])
 guard=view.piece("blademaster",null)
 guard.material_override.set_shader_parameter("poses",atlas)
 guard.hide()
 Mark.install(view.world,view.actor[0][0].material_override)
 for node in view.targets:Mark.install(view.world,node.material_override)
 record(view.bank,"memory",atlas,clips.rewind,int(info.poses))

# Keep the recorded interval paired with its texture. Reuse the regular running range for other characters.
func record(bank,tag:String,poses:Texture2D,clip:Dictionary,count:int)->void:
 bank.bind_echo(tag,["blademaster"],Vector2(20.,39.),Vector2(.0,19.))
 var ghost:ShaderMaterial=bank.batches["copy/"+tag+"/blademaster"].material_override
 ghost.set_shader_parameter("poses",poses)
 ghost.set_shader_parameter("last",count-1)
 var entry:Dictionary=bank.doubles[tag]
 entry.run=Vector2(clip.offset,clip.offset+clip.frames-1.)
 entry.interval=Vector2(clip.start,clip.end)

func prime(b,p:Vector3,q:Vector3)->void:
 for key in PRIME:
  for t in PRIME[key]:b.cast(key,p,q,.61,Arts.Book.ROWS[key].hit+t,168)
 guard.show()

func reset(view)->void:
 guard.hide()
 Mark.clear(view.actor[0][0])
 for node in view.targets:Mark.clear(node)

func select_cast(view)->void:
 var key:String=view.key
 for actor in view.actor:
  for mesh in actor:mesh.hide()
 view.actor[0][0].show()
 view.actor[0][1].visible=key in ["mirage","riposte"]
 for pair in view.actor:pair[0].material_override.set_shader_parameter("poses",atlas)
 guard.visible=key=="riposte"
 marks.clear()
 releases.clear()
 path.clear()
 for j in 3:
  var unit:MeshInstance3D=view.targets[j]
  unit.hide()
  var at:=station(view,j)
  if at==Vector3.INF:continue
  unit.visible=key!="banner"
  marks.append(view.bank.on_ground(at)+UP*height(key))
 match key:
  "salvo","brand":
   for j in 3:
    var t:float=view.row.draw[j] if key=="salvo" else view.row.launch+Arts.beat(view.row,j)
    releases.append(socket(view,t,j==1))
  "glaive":
   releases.append(socket(view,view.row.launch))
   releases.append(socket(view,view.row.after[-1]))
  "miasma":
   releases.append(socket(view,view.row.launch))
   releases.append(socket(view,view.row.launch,true))

func height(key:String)->float:
 if key=="banner":return 1.117
 if key=="salvo":return .0
 if key=="mirage":return 1.057
 return 1.141

func station(view,j:int)->Vector3:
 var p:Vector3=view.origin
 var q:Vector3=view.goal
 var r:float=view.row.radius
 match view.key:
  "mirage":return q+[Vector3.ZERO,Vector3(.864,.0,1.237),Vector3(-.812,.0,-1.627)][j]
  "glaive":return p.lerp(q,[.456,.736,1.][j])+Vector3.BACK*[-.31,.34,.0][j]
  "brand":return q if j==0 else Vector3.INF
  "miasma":return q+Vector3([-.42,.16,.644][j],.0,[.402,-.615,.19][j])*r
  "salvo":return Salvo.destination(view.bank,p,q,r,PackedVector3Array(),j)
  "banner":return p+Vector3([1.931,3.58,5.033][j],.0,[-1.36,1.138,-.681][j])
 return Vector3.INF

func pose(key:String,t:float)->float:
 var row:Dictionary=clips[key]
 var a:=Rewind.elapsed(t) if key=="rewind" else t
 if key=="mirage":
  var source:Dictionary=Arts.Book.ROWS.mirage
  var final:float=source.after[-1]
  if t>=final:a=final+maxf(.0,t-final-source.blade[1])
 elif key=="riposte":
  var hit:float=Arts.Book.ROWS[key].after[-1]
  var dt:=t-hit
  if dt<0.:a+=dt*.98*pow(maxf(0.,1.+dt/.229),2.)
  else:a-=dt*.76*(1.-smoothstep(.011,.175,dt))
 return row.offset+clampf(inverse_lerp(row.start,row.end,a),.0,1.)*(row.frames-1.)

func body(view,t:float)->Transform3D:
 var p:Vector3=view.origin
 var q:Vector3=view.goal
 var at:=p
 var turn:=Basis(UP,PI*.5)
 match view.key:
  "mirage":at=view.bank.on_ground(Mirage.lunge(p,q,t))
  "rewind":
   var time:=Rewind.elapsed(t)
   at=Rewind.trace(view.bank,p,q,marks,time)
   var recoil:=wound(t)
   turn=Basis(UP,Rewind.heading(p,q,marks,time))*Basis(Vector3.RIGHT,-.487*recoil)
   at+=Vector3.RIGHT*.12*recoil
  "riposte":
   var finish:float=view.row.after[-1]
   var slip:=smoothstep(.0,.109,t)-smoothstep(.24,.421,t)
   var step:=smoothstep(finish-.178,finish-.063,t)
   at=view.bank.on_ground(p+Vector3(.379*step-.157*slip,.0,-.308*step))
  "phoenix":
   var hurt:=smoothstep(-1.12,-.136,t)-smoothstep(2.79,3.931,t)
   at+=UP*(.59*sin(PI*smoothstep(3.41,4.974,t))-.058*hurt)
 return Transform3D(turn,at)

func wound(t:float)->float:
 return smoothstep(.0,Arts.Book.ROWS.rewind.arrest,Rewind.shard_time(t))

func socket(view,t:float,left:=false)->Vector3:
 var frame:=pose(view.key,t)
 return body(view,t)*view.roles.at(palm if left else hands,frame)

func blade(view,key:String,f:float,actor:Transform3D)->Transform3D:
 var clip:Dictionary=clips[key]
 var offset:=int(clips.mirage.frames) if key=="riposte" else 0
 var frame:=clampf(f-clip.offset,0.,clip.frames-1.)+offset
 var i:=int(frame)
 var rotation:=Basis(cuts[i].slerp(cuts[mini(cuts.size()-1,i+1)],fposmod(frame,1.)))
 var hand:Vector3=view.roles.at(hands,f)
 if key=="mirage" and not marks.is_empty():
  # Align the point over the final frames. Keep the grip and blade length fixed even on uneven ground.
  var when:=lerpf(clip.start,clip.end,frame/(clip.frames-1.))
  var aim:=1.-smoothstep(.0,.057,absf(when-Arts.Book.ROWS.mirage.after[-1]))
  var goal:Vector3=actor.affine_inverse()*marks[0]-hand
  if aim>.0 and goal.length_squared()>.01:
   var steel:Vector3=rotation*(view.points[-1]-pivot)
   var correct:=Quaternion(steel.normalized(),goal.normalized())
   rotation=Basis(Quaternion.IDENTITY.slerp(correct,aim))*rotation
 return actor*Transform3D(rotation,hand-rotation*pivot)

# Reconstruct the preceding arc at a fixed sub-frame interval even on the very first frame after a seek.
func trace(view,t:float)->void:
 var dt:float=t-view.row.after[-1]
 if dt<-.227 or dt>.485:
  path.clear()
  return
 path.resize(2*Edge.FRAMES)
 for i in Edge.FRAMES:
  var at:=t-(i+1)*Edge.STEP
  var xf:=blade(view,view.key,pose(view.key,at),body(view,at))
  path[2*i]=xf*pivot
  path[2*i+1]=xf*view.points[-1]

func afterimages(view,t:float)->void:
 var end:float=t-view.row.after[-1]
 var lead:=smoothstep(-.107,-.032,end)-smoothstep(.0,.074,end)
 var cross:=smoothstep(.052,.091,end)-smoothstep(.17,.26,end)
 for i in range(1,view.actor.size()):
  var at:=t-.032*i
  var phase:=pose("mirage",at)
  var weight:=(lead*.299+cross*.32)/i
  var location:=body(view,at)
  for j in 2:
   var ghost:MeshInstance3D=view.actor[i][j]
   ghost.visible=weight>.002
   if not ghost.visible:continue
   ghost.transform=location if j==0 else blade(view,"mirage",phase,location)
   var mat:ShaderMaterial=ghost.material_override
   mat.set_shader_parameter("pose",phase if j==0 else view.grips.size()-1.)
   mat.set_shader_parameter("energy",weight)
   mat.set_shader_parameter("age",at)
   mat.set_shader_parameter("hue",Vector3(.094,.641,1.24) if i==1 else Vector3(.51,.17,1.41))

func draw_at(view,t:float,seconds:float)->void:
 var key:String=view.key
 var f:=pose(key,t)
 var actor:MeshInstance3D=view.actor[0][0]
 actor.transform=body(view,t)
 var lit_at:=Rewind.motion(t) if key=="rewind" else t
 var tint:=Vector3.ONE*(1.43+.41*exp(-absf(lit_at)*8.12))
 view.roles.present(actor,f,tint)
 var a:Vector3=actor.transform*view.roles.at(hands,f)
 var z:Vector3=actor.transform*view.roles.at(palm,f)
 if key in ["mirage","riposte"]:
  var sword:MeshInstance3D=view.actor[0][1]
  sword.transform=blade(view,key,f,actor.transform)
  view.roles.present(sword,view.grips.size()-1.,tint)
  sword.material_override.set_shader_parameter("glow_power",1.74)
  a=sword.transform*pivot
  z=sword.transform*view.points[-1]
  trace(view,t)
  if key=="mirage":afterimages(view,t)
 match key:
  "glaive","miasma":
   if t>=view.row.launch:
    a=releases[0]
    z=releases[1]
    if key=="glaive" and t>=view.row.after[-1]:z=socket(view,t)
  "phoenix":
   var fire:=smoothstep(-.671,.226,t)-smoothstep(3.216,4.323,t)
   var lit:=smoothstep(-.79,-.19,t)-smoothstep(4.31,4.91,t)
   Mark.paint(actor,3,t,fire,lit)
  "rewind":Mark.paint(actor,4,lit_at,wound(t),wound(t))
 if key=="riposte":foes.duel(view,self,t)
 var echo:="memory" if key=="rewind" else ""
 view.bank.cast(key,view.origin,view.goal,view.row.radius,seconds,73,view.hue,-1.,a,z,marks,echo,releases,path)
 if key not in ["riposte","rewind","phoenix"]:
  for j in marks.size():foes.draw_at(view,self,j,t)
