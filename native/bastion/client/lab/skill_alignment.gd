# Validate submitted transforms, sockets, event overrides and the reversible motion of the new casts.
extends RefCounted
const Arts=preload("res://skills/arts.gd")
const Duel=preload("res://skills/riposte.gd")
const Breath=preload("res://skills/miasma.gd")
const Burst=preload("res://skills/salvo.gd")
const UP=Vector3.UP

static func check(qa,view,key:String)->void:
 var cast=view.roles.acts
 if key in ["mirage","riposte"]:preload("res://lab/blade_checks.gd").check(qa,view,cast)
 match key:
  "mirage":
   custom(qa,view)
   mirrors(qa,view,cast)
  "glaive":wheel(qa,view,cast)
  "riposte":bind_edges(qa,view,cast)
  "brand":barbs(qa,view,cast)
  "miasma":poison(qa,view,cast)
  "salvo":shells(qa,view,cast)
  "banner":plant(qa,view,cast)
  "rewind":reverse(qa,view,cast)
  "phoenix":phoenix(qa,view)

static func mirrors(qa,view,cast)->void:
 var swords:MultiMesh=view.bank.lists["copy//blade-sword"]
 var bodies:MultiMesh=view.bank.lists["copy//blademaster"]
 var delta:=.0
 for j in 3:
  view.draw_at(view.row.hit+Arts.beat(view.row,j))
  qa.verify(swords.visible_instance_count==3 and bodies.visible_instance_count==3,"missing mirror strike")
  var m:=swords.get_instance_transform(j)
  var pose:=swords.get_instance_custom_data(j).r
  var point:Vector3=m*view.roles.at(view.points,pose)
  delta=maxf(delta,point.distance_to(cast.marks[j]))
  qa.verify(bodies.get_instance_transform(j)==m and bodies.get_instance_custom_data(j).r==pose,"mirror blade")
 view.draw_at(view.row.hit+view.row.after[-1])
 var tip:Vector3=view.actor[0][1].transform*view.points[-1]
 var aim:Vector3=cast.marks[0]
 var error:=Vector2(tip.x-aim.x,tip.z-aim.z).length()
 print("MIRAGE reflection error=",delta," finisher horizontal=",error," point=",tip-aim)
 qa.verify(delta<.006 and error<.008 and absf(tip.y-aim.y)<.01,"mirror blade contact")
 qa.verify(swords.visible_instance_count==0 and bodies.visible_instance_count==0,"mirrors on final strike")

static func wheel(qa,view,cast)->void:
 var row:Dictionary=view.row
 var hub:MultiMesh=view.bank.lists.hub
 var delta:=.0
 for j in 5:
  var t:float=row.launch if j==0 else Arts.beat(row,j-1)
  view.draw_at(row.hit+t)
  var aim:Vector3=cast.socket(view,t) if j==0 or j==4 else cast.marks[j-1]
  delta=maxf(delta,hub.get_instance_transform(0).origin.distance_to(aim))
  qa.verify(view.bank.live.sickles==3 and view.bank.live.wheel==1,"incomplete wheel")
 print("GLAIVE release, pass and catch error=",delta)
 qa.verify(delta<.002,"wheel path")
 view.draw_at(row.hit+row.after[-1]+.064)
 qa.verify(hub.get_instance_transform(0).origin.distance_to(cast.socket(view,row.after[-1]+.064))<.002,"catch")

static func bind_edges(qa,view,cast)->void:
 var worst:=.0
 var contact:=.0
 var row:Dictionary=view.row
 for i in 19:
  var t:float=row.after[0]*i/18.
  view.draw_at(row.hit+t)
  var mine:Transform3D=view.actor[0][1].transform
  var hilt:Vector3=mine*cast.pivot
  var their:Transform3D=view.bank.lists.foe_sword.get_instance_transform(0)
  var mark:=Duel.meet(hilt,mine*view.points[-1],t)
  var v:Vector3=mark-cast.marks[1]
  worst=maxf(worst,hilt.distance_to(cast.socket(view,t)))
  var edge:Vector3=their*Vector3(0.,-.5,0.)-cast.marks[1]
  var closest:=v.project(edge).limit_length(edge.length())
  contact=maxf(contact,v.distance_to(closest))
  qa.verify(edge.dot(v)>=0. and (their*Vector3(0.,.402,0.)).distance_to(cast.marks[1])<.002,"foe grip")
 view.draw_at(row.hit+row.after[-1])
 var tip:Vector3=view.actor[0][1].transform*view.points[-1]
 var offset:Vector3=tip-cast.marks[0]
 print("RIPOSTE grip=",worst," bind=",contact," final delta=",offset)
 qa.verify(worst<.002 and contact<.003,"swords failed to meet")
 qa.verify(offset.length()<.005,"return stroke")
 view.draw_at(row.hit+row.after[-1]+.34)
 qa.verify(cast.guard.position.y-view.goal.y>.74,"counter did not lift opponent")

static func barbs(qa,view,cast)->void:
 var row:Dictionary=view.row
 var spikes:MultiMesh=view.bank.lists.soulthorn
 var worst:=.0
 for j in 3:
  var t:=Arts.beat(row,j)
  for k in [row.launch-.096,row.launch,0.]:
   view.draw_at(row.hit+t+k)
   var xf:=spikes.get_instance_transform(j)
   var target:Vector3=cast.marks[0] if k==0. else cast.socket(view,t+k,j==1)
   var at:=xf*Vector3(0.,.383 if k<0. else -.49,0.)
   worst=maxf(worst,at.distance_to(target))
  view.draw_at(row.hit+t+.061)
  var state:Color=view.bank.lists.evil_eye.get_instance_custom_data(0)
  qa.verify(absf(state.g-(j+1.)/3.)<.001,"soul mark count")
 print("BRAND hand and chest error=",worst)
 qa.verify(worst<.002,"barb socket")

static func poison(qa,view,cast)->void:
 var row:Dictionary=view.row
 view.draw_at(row.hit+row.launch)
 var hand:Vector3=cast.releases[0].lerp(cast.releases[1],.5)
 var phase:Vector3=view.bank.lists.glob.get_instance_transform(0).origin
 qa.verify(phase.distance_to(hand)<.002,"acid release")
 view.draw_at(row.hit-.001)
 qa.verify(view.bank.live.glob==1 and view.bank.live.vitriol==0,"acid leaked before splash")
 var worst:=.0
 for point in cast.marks:
  var age:=Breath.splash_time(view.goal,point,row.radius)
  view.draw_at(row.hit+age)
  var edge:float=view.bank.lists.vitriol.get_instance_custom_data(0).g*row.radius
  var dist:=Vector2(view.goal.x-point.x,view.goal.z-point.z).length()
  worst=maxf(worst,absf(edge-dist))
 print("MIASMA boundary error=",worst)
 qa.verify(worst<.002 and view.bank.live.glob==0,"acid reaction outside pool")

static func shells(qa,view,cast)->void:
 var row:Dictionary=view.row
 var grenades:MultiMesh=view.bank.lists.grenade
 var worst:=.0
 var bounce:=.0
 for j in 3:
  var t:=Arts.beat(row,j)
  for age:float in [row.draw[j]-.094,row.draw[j],t-Burst.REBOUND]:
   view.draw_at(row.hit+age)
   var found:=false
   for i in grenades.visible_instance_count:
    if int(grenades.get_instance_custom_data(i).b)!=j:continue
    var p:=grenades.get_instance_transform(i).origin
    found=true
    if age<=row.draw[j]:worst=maxf(worst,p.distance_to(cast.socket(view,age,j==1)))
    else:bounce=maxf(bounce,absf(p.y-view.bank.floor_at(p)-row.radius*.068))
   qa.verify(found,"missing shell")
  view.draw_at(row.hit+t+.001)
  var pos:Vector3=view.bank.lists.powder.get_instance_transform(j).origin
  worst=maxf(worst,pos.distance_to(cast.marks[j]))
  qa.verify(view.bank.live.powder==j+1,"detonation order")
 print("SALVO hand and detonation error=",worst," floor error=",bounce)
 qa.verify(worst<.002 and bounce<.002,"grenade path")

static func plant(qa,view,cast)->void:
 var row:Dictionary=view.row
 view.draw_at(row.hit)
 var foot:Transform3D=view.bank.lists.staff.get_instance_transform(0)
 var worst:=.0
 var heel:=Vector3.DOWN*1.018
 var align:=.0
 for i in 48:
  var age:=lerpf(-row.hit,1.,i/47.)
  view.draw_at(row.hit+age)
  var spear:Transform3D=view.bank.lists.staff.get_instance_transform(0)
  for hand in [cast.socket(view,age),cast.socket(view,age,true)]:
   var dist:float=(hand-spear.origin).cross(spear.basis.y.normalized()).length()
   align=maxf(align,dist)
 qa.verify(align<.008,"rally grip")
 for j in 3:
  view.draw_at(row.hit+row.after[j]+.001)
  var at:Transform3D=view.bank.lists.staff.get_instance_transform(0)
  var glow:Vector3=view.bank.lists.answer.get_instance_transform(j).origin
  worst=maxf(worst,glow.distance_to(view.roles.allies[j].position+UP*cast.height("banner")))
  qa.verify((at*heel).distance_to(foot*heel)<.003,"planted banner moved")
  qa.verify(view.bank.live.answer==j+1,"wrong rally order")
 print("BANNER chest error=",worst," grip=",align)
 qa.verify(worst<.002,"rally off target")

static func reverse(qa,view,cast)->void:
 var row:Dictionary=view.row
 var worst:=.0
 cast.marks.append(view.origin.lerp(view.goal,.41)+Vector3.BACK*1.8)
 cast.marks.append(view.origin.lerp(view.goal,.61)+Vector3.FORWARD*1.6)
 for i in range(1,18):
  var t:float=i/18.
  view.draw_at(row.hit+lerpf(row.launch,0.,t))
  var foot:Vector3=view.actor[0][0].position
  view.draw_at(row.hit+lerpf(row.after[-1],row.after[0],t))
  worst=maxf(worst,foot.distance_to(view.actor[0][0].position))
 cast.marks.clear()
 view.draw_at(row.hit+.137)
 var part:MultiMesh=view.bank.lists.shrapnel
 var age:=part.get_instance_custom_data(0).r
 view.draw_at(row.hit+row.after[0]-.137)
 qa.verify(absf(part.get_instance_custom_data(0).r-age)<.0001,"shrapnel did not reverse")
 view.draw_at(row.hit+row.after[0]+.002)
 qa.verify(not part.visible_instance_count,"shattered armour left behind")
 print("REWIND curved track error=",worst)
 qa.verify(worst<.002,"lost recorded route")
 view.draw_at(row.hit+row.after[-1])
 qa.verify(view.actor[0][0].position.distance_to(view.origin)<.002,"lost origin")

static func phoenix(qa,view)->void:
 var row:Dictionary=view.row
 var actor:MeshInstance3D=view.actor[0][0]
 view.draw_at(row.hit+row.after[1])
 var state:Vector4=actor.material_override.get_shader_parameter("injury")
 var wings:MultiMesh=view.bank.lists.firebird
 var a:=wings.get_instance_transform(0)
 var glow:MultiMesh=view.bank.lists.wingfire
 qa.verify(state.z==1. and wings.visible_instance_count==1 and view.bank.live.pinions==2,"missing rebirth")
 qa.verify(a==glow.get_instance_transform(0),"wingfire origin")
 qa.verify(glow.get_instance_custom_data(0)==wings.get_instance_custom_data(0),"wingfire pose")
 var height:float=a.origin.y-view.origin.y
 view.draw_at(row.hit+row.after[2]+.24)
 qa.verify(view.bank.live.firefeathers==1 and not wings.visible_instance_count,"landing")
 view.draw_at(row.hit+row.after[-1]+.61)
 state=actor.material_override.get_shader_parameter("injury")
 print("PHOENIX rise=",height," remaining dissolve=",state.z)
 qa.verify(height>row.radius*.83 and state.z==0.,"failed to reform")

static func custom(qa,view)->void:
 var bank=view.world.visual.rites
 bank.bind_echo("guard",["guardsman"],Vector2(20.,39.),Vector2(.0,19.),.524,Vector3(.342,.89,1.714),.63)
 var event:={"id":182,"key":"skill/mirage","echo":"guard","impact":.78,"radius":3.78}
 bank.begin()
 qa.verify(bank.draw(event,view.origin,view.goal,.78,4.,view.origin),"custom mirror event")
 bank.finish()
 qa.verify(bank.live["copy/guard/guardsman"]==3 and not bank.live["copy//blademaster"],"character binding")
 var copy:MultiMesh=bank.lists["copy/guard/guardsman"]
 var target:=copy.get_instance_transform(0)*Vector3(.342,.89,1.714)
 qa.verify(Vector2(target.x-view.goal.x,target.z-view.goal.z).length()<.003,"custom reach")
 qa.verify(absf(copy.get_instance_custom_data(0).r-31.97)<.001,"custom strike time")
 bank.begin()
 var row:Dictionary=Arts.Book.ROWS.rewind
 var age:float=row.hit+row.after[0]+.28
 var event2:={"id":193,"key":"skill/rewind","echo":"guard","radius":row.radius}
 bank.draw(event2,view.origin,view.goal,age,row.life,view.origin)
 bank.finish()
 var forward:=Arts.Motion.direction(view.origin,view.goal).rotated(UP,.524)
 qa.verify(copy.visible_instance_count>0 and copy.get_instance_transform(0).basis.z.dot(forward)>.99999,
  "custom running direction")
 bank.begin()
 var release:=Vector3(-1.73,1.41,.76)
 var from:=PackedVector3Array([release])
 event={"id":273,"key":"skill/salvo","impact":1.31,"launches":from,"radius":3.2}
 qa.verify(bank.draw(event,view.origin,view.goal,1.31+Arts.Book.ROWS.salvo.draw[0]*1.31/1.48,5.,view.origin),"throw")
 bank.finish()
 var at:Vector3=bank.lists.grenade.get_instance_transform(0).origin
 qa.verify(at.distance_to(release)<.002,"event release override")
 bank.begin()
 bank.finish()
 qa.verify(not bank.active and not bank.overflow,"custom cast leak")
