# Inspect the actual submitted geometry and the baked wrist at the contact instants of the eight casts.
extends RefCounted
const Score=preload("res://skills/sequence.gd")
const Leader=preload("res://skills/leader.gd")
const UP=Vector3.UP
const Tracks=preload("res://lab/blade_checks.gd")
const Rift=preload("res://skills/rift.gd")

static func check(qa,view,key:String)->void:
 if key not in Score.KEYS:return
 var marks:PackedVector3Array=view.roles.ensemble.marks
 qa.verify(marks.size()==(0 if key=="gate" else 3),key+" receiver count")
 var row:Dictionary=view.row
 var a:float=view.moves[key].end
 var pose:float=view.roles.frame(view,a)
 var rest:float=view.roles.frame(view,a+.00001)
 var palm:Vector3=view.roles.at(view.hands,pose)
 qa.verify(palm.distance_to(view.roles.at(view.hands,rest))<.001,key+" discontinuous recovery")
 qa.verify(not view.roles.archer[0].visible and view.actor[0][1].visible==(key=="rift"),key+" prop state")
 qa.verify(view.roles.allies[0].visible==(key=="seraph"),key+" wrong recipient")
 match key:
  "tempest":discharge(qa,view,marks)
  "glacier":freeze(qa,view,marks)
  "firestorm":vortex(qa,view)
  "gate":gate(qa,view)
  "briar":bind(qa,view,marks)
  "rift":blade(qa,view)
  "seraph":wings(qa,view,marks)
  "bloodmoon":
   siphon(qa,view,marks)
   custom(qa,view)
 var sample:float=row.hit+row.after[-1]+.017
 var visible:int=qa.sample(view,sample)
 qa.sample(view,.33)
 qa.verify(visible!=0 and qa.sample(view,sample)==visible,key+" release rewind")
 print("CONTACT ",key," events=",1+row.after.size()," receivers=",marks.size())

static func near(list:MultiMesh,point:Vector3,end:=false)->float:
 var error:=INF
 for i in list.visible_instance_count:
  var xf:=list.get_instance_transform(i)
  var at:=xf*Vector3.BACK if end else xf.origin
  error=minf(error,at.distance_to(point))
 return error

static func discharge(qa,view,marks:PackedVector3Array)->void:
 for j in 3:
  var hit:float=view.row.hit+Score.beat(view.row,j)
  view.draw_at(hit-.021)
  var error:=INF
  for key in Leader.KEYS:error=minf(error,near(view.bank.lists[key],marks[j],true))
  qa.verify(error>.07,"early lightning")
  view.draw_at(hit+.001)
  for key in Leader.KEYS:error=minf(error,near(view.bank.lists[key],marks[j],true))
  qa.verify(error<.002,"lightning endpoint")
  qa.verify(near(view.bank.lists.channel,view.bank.on_ground(marks[j]))<.002,"ungrounded lightning")

static func freeze(qa,view,marks:PackedVector3Array)->void:
 var ice:MultiMesh=view.bank.lists.crystals
 for point in marks:
  var t:float=view.row.hit+Score.frozen(view.goal,point,view.row.radius)
  view.draw_at(t-.011)
  qa.verify(near(view.bank.lists.glare,point)>.03,"premature freezing")
  view.draw_at(t+.003)
  qa.verify(near(view.bank.lists.glare,point)<.002,"missed ice front")
 view.draw_at(view.row.hit+view.row.after[0]+.44)
 qa.verify(ice.visible_instance_count==1 and view.bank.live.collars==3,"missing ice")
 for point in marks:
  qa.verify(near(view.bank.lists.collars,view.bank.on_ground(point))<.002,"misplaced ice")
 view.draw_at(view.row.hit+view.row.after[-1]+.422)
 qa.verify(not ice.visible_instance_count and view.bank.live.splinters>0,"ice failed to split")

static func vortex(qa,view)->void:
 var end:float=view.row.after[-1]
 var funnel:MultiMesh=view.bank.lists.funnel
 for step in 17:
  var u:=step/16.
  view.draw_at(view.row.hit+u*end)
  var target:Vector3=view.bank.on_ground(Score.path(view.origin,view.goal,u))
  qa.verify(near(funnel,target)<.002,"fire vortex path")
  var track:MultiMesh=view.bank.lists.blackened
  qa.verify(absf(track.get_instance_custom_data(0).r-u)<.001,"scorched ahead of vortex")
 view.draw_at(view.row.hit+end+1.54)
 qa.verify(view.bank.live.funnel==0 and view.bank.live.torch>0,"burnt ground did not remain")

static func gate(qa,view)->void:
 var spirits:MultiMesh=view.bank.lists.revenants
 var eye:MultiMesh=view.bank.lists.threshold
 for j in 3:
  view.draw_at(view.row.hit+view.row.after[j]+.001)
  qa.verify(spirits.visible_instance_count==j+1,"missing spectre")
  qa.verify(eye.visible_instance_count==1 and view.bank.live.warden==1,"closed gate at release")
  var door:=eye.get_instance_transform(0)
  var start:=spirits.get_instance_transform(j).origin
  view.draw_at(view.row.hit+view.row.after[j]+.493)
  var step:=spirits.get_instance_transform(j).origin-start
  qa.verify(step.dot(door.basis.z.normalized())>.41,"spectre direction")
 view.draw_at(view.row.hit+view.row.after[3]+1.37)
 qa.verify(eye.visible_instance_count==0 and not view.bank.live.lintel,"gate left above ground")

static func bind(qa,view,marks:PackedVector3Array)->void:
 view.draw_at(view.row.hit+view.row.after[1])
 var vines:MultiMesh=view.bank.lists.withes
 qa.verify(vines.visible_instance_count==4,"cage or personal shoots missing")
 for i in marks.size():
  var foot:Vector3=view.bank.on_ground(marks[i])
  qa.verify(vines.get_instance_transform(i+1).origin.distance_to(foot)<.002,"unrooted vine")
  qa.verify(vines.get_instance_custom_data(i+1).a<-.99,"unbound target")
 view.draw_at(view.row.hit+view.row.after[-1]+1.19)
 qa.verify(not view.bank.live.thorn_arch and not view.bank.live.withes and view.bank.live.fronds==1,"vine release")

static func blade(qa,view)->void:
 var sword:MeshInstance3D=view.actor[0][1]
 var body:MeshInstance3D=view.actor[0][0]
 var hands:Image=view.special.get_image()
 var steel:Image=sword.material_override.get_shader_parameter("poses").get_image()
 var rows:=int(view.world.meshes.blademaster.rows)
 var step:=int(view.world.meshes["blade-sword"].rows)
 var hilt:Vector3=qa.marker(steel,1554,step,view.grips.size()-1)
 var error:=.0
 for i in ceili(view.row.life*60.):
  var age:=i/60.
  view.draw_at(age)
  var f:float=view.roles.frame(view,age-view.row.hit)
  var a:Vector3=qa.marker(hands,4010,rows,int(f))
  var b:Vector3=qa.marker(hands,4010,rows,mini(int(f)+1,view.hands.size()-1))
  var hand:Vector3=body.transform*a.lerp(b,fposmod(f,1.))
  error=maxf(error,hand.distance_to(sword.transform*hilt))
 print("RIFT wrist hilt max=",error)
 qa.verify(error<.011,"rift sword slipped")
 var cast=view.roles.ensemble
 var hit:float=view.row.hit
 var offsets:Array=[view.row.after[1],.0,view.row.after[0]]
 Tracks.history(qa,view,cast,hit,offsets,Rift.WINDOW)
 Tracks.event(qa,view,cast,hit)
 for mark in cast.marks:Tracks.contact(qa,view,"cutthrough",hit+view.row.after[-1],mark,1)
 for j in 3:
  view.draw_at(view.row.hit+Score.beat(view.row,j)+.013)
  qa.verify(view.bank.live.incision==j+1 and view.bank.live.mirror==1,"missing cut")
 view.draw_at(view.row.hit+view.row.after[-1]+.433)
 qa.verify(view.bank.live.incision==0 and view.bank.live.mirror==1,"shards missing")
 check_glass(qa,view,cast.marks)

# Every face belongs to a single section of the image. A cut must not bisect a flying shard.
static func panes(qa,mesh:Mesh,close:bool)->void:
 var arrays:=mesh.surface_get_arrays(0)
 var vertices:PackedVector3Array=arrays[Mesh.ARRAY_VERTEX]
 var pivot:PackedVector2Array=arrays[Mesh.ARRAY_TEX_UV2]
 var uv:PackedVector2Array=arrays[Mesh.ARRAY_TEX_UV]
 var indices:PackedInt32Array=arrays[Mesh.ARRAY_INDEX]
 var walls:=0
 var faces:=0
 var area:=.0
 for i in range(0,indices.size(),3):
  var j:=indices[i]
  if uv[j].x<.0:
   walls+=1
   continue
  var a:=vertices[j]
  var b:=vertices[indices[i+1]]
  var c:=vertices[indices[i+2]]
  area+=.5*(b-a).cross(c-a).length()
  faces+=1
  qa.verify(pivot[j]==pivot[indices[i+1]] and pivot[j]==pivot[indices[i+2]],"rift face split at a pivot")
  for k in 3:
   var n:=Vector3(-sin(Rift.ANGLES[k]),cos(Rift.ANGLES[k]),.0)
   var h:=Rift.OFFSET[k]
   var side:=signf(a.dot(n)-h)
   var distance:=minf(side*(b.dot(n)-h),side*(c.dot(n)-h))
   qa.verify(distance>-.00001,"rift face crosses stroke "+str(k))
 qa.verify(area>2.71 and area<2.74,"rift aperture coverage")
 qa.verify(walls==(2*faces if close else 0),"rift bevel count")
 print("RIFT faces=",faces," bevels=",walls," area=",area)

static func check_glass(qa,view,marks:PackedVector3Array)->void:
 var bank=view.bank
 for key in ["mirror",bank.reduced.mirror]:panes(qa,bank.lists[key].mesh,key=="mirror")
 var end:float=view.row.hit+view.row.after[-1]
 for i in marks.size():
  var leg:=Rift.recoil(view.origin,view.goal,marks[i])
  var ground:Vector3=bank.on_ground(marks[i])
  view.draw_at(end+.026)
  qa.verify(view.targets[i].position.distance_to(ground)<.001,"early rift launch")
  view.draw_at(end+.027+.347+.036*i)
  var rest:Vector3=bank.on_ground(ground+leg*1.69)
  qa.verify(view.targets[i].position.distance_to(rest)<.001,"rift landing off course")

static func wings(qa,view,marks:PackedVector3Array)->void:
 for j in 3:
  var hit:float=view.row.hit+view.row.after[j]
  view.draw_at(hit-.023)
  var ground:Vector3=view.bank.on_ground(marks[j])
  qa.verify(near(view.bank.lists.sunpool,ground)>.03,"early blessing")
  view.draw_at(hit+.001)
  var pos:Vector3=view.actor[0][0].position
  var back:=pos+UP*1.414-Vector3.RIGHT*.13
  qa.verify(near(view.bank.lists.remiges,back)<.002,"wing attachment")
  qa.verify(near(view.bank.lists.sunbeam,marks[j],true)<.002,"missed ally")
  qa.verify(near(view.bank.lists.sunpool,ground)<.002,"blessing on wrong ground")
 view.draw_at(view.row.life-.214)
 qa.verify(view.actor[0][0].position.is_equal_approx(view.origin) and not view.bank.live.remiges,"landing")

static func siphon(qa,view,marks:PackedVector3Array)->void:
 var threads:MultiMesh=view.bank.lists.siphon
 var error:=.0
 for j in 3:
  view.draw_at(view.row.hit+view.row.draw[j]-.007)
  qa.verify(near(threads,marks[j])>.01,"early draw")
  for i in 13:
   var t:float=view.row.after[j]-.56+i*.0467
   view.draw_at(view.row.hit+t)
   var f:float=view.roles.frame(view,t)
   var hand:Vector3=view.actor[0][0].transform*view.roles.at(view.hands,f)
   var found:=false
   for k in threads.visible_instance_count:
    var data:=threads.get_instance_custom_data(k)
    if int(data.a)!=j:continue
    var xf:=threads.get_instance_transform(k)
    found=true
    error=maxf(error,maxf(xf.origin.distance_to(marks[j]),(xf*Vector3.BACK).distance_to(hand)))
    if i==12:qa.verify(absf(data.g-1.)<.001,"late transfer")
   qa.verify(found,"missing blood stream")
 print("BLOODMOON max error=",error)
 qa.verify(error<.002,"lost siphon socket")

static func custom(qa,view)->void:
 var bank=view.world.visual.rites
 var from:=Vector3(-1.43,1.32,1.71)
 var grip:=Vector3(1.02,1.51,-4.18)
 var event:={"id":93,"key":"skill/bloodmoon","radius":2.61,"color":Color(.71,.32,1.),"impact":.67,
  "grip":grip,"points":PackedVector3Array([from])}
 bank.begin()
 qa.verify(bank.draw(event,view.origin,view.goal,.67+.43,5.,view.origin),"missing event")
 bank.finish()
 var stream:MultiMesh=bank.lists.siphon
 qa.verify(stream.visible_instance_count==1 and near(stream,from)<.002,"event source")
 qa.verify(near(stream,grip,true)<.002 and stream.get_instance_color(0).g<.36,"event hand or colour")
 qa.verify(absf(stream.get_instance_custom_data(0).r+.4)<.001,"event retime")
 bank.begin()
 bank.finish()
 qa.verify(not stream.visible_instance_count and not bank.active and not bank.overflow,"event cleanup")
