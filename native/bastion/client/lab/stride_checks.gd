# Compare body, pose and heading against the actor that actually crossed the stage.
extends RefCounted
const Wake=preload("res://skills/wake.gd")

static func check(qa,view)->void:
 var tag:="copy/sprint/blademaster"
 var mesh:MultiMesh=view.bank.lists[tag]
 var hit:float=view.row.hit
 var boot:int=qa.sample(view,hit+.043)
 qa.verify(not mesh.visible_instance_count,"runner appeared before launch")
 var worst:=.0
 for t:float in [.81,1.21,1.47,1.853,2.11]:
  var before:int=qa.sample(view,t+hit)
  qa.verify(mesh.visible_instance_count==3,"missing runner "+view.key)
  for j in mesh.visible_instance_count:
   var state:=mesh.get_instance_custom_data(j)
   var past:float=t-Wake.LAG[2-j]
   var xf:=mesh.get_instance_transform(j)
   var wanted:Transform3D=view.body(past)
   worst=maxf(worst,xf.origin.distance_to(wanted.origin))
   qa.verify(xf.basis.is_equal_approx(wanted.basis),"turned echo")
   qa.verify(absf(state.r-view.pose(past))<.0001 and absf(state.g-past)<.0001,"runner pose clock")
   qa.verify(state.a==(3. if view.key=="dash" else 4.),"wrong runner palette")
  qa.sample(view,view.row.life)
  qa.verify(not mesh.visible_instance_count and before==qa.sample(view,t+hit),"stride seek")
 qa.verify(worst<.0001 and boot==qa.sample(view,hit+.043),"stride path")
 custom(qa,view)
 equipment(qa,view)
 print("STRIDE ",view.key," tracked poses=15 max distance=",worst)

static func custom(qa,view)->void:
 var bank=view.world.visual.rites
 bank.bind_echo("runner",["guardsman"],Vector2(20.,39.),Vector2(.0,19.),.38)
 var event:={"id":791,"key":"skill/"+view.key,"echo":"runner","radius":1.,"impact":.69}
 var tag:="copy/runner/guardsman"
 var copy:MultiMesh=bank.lists[tag]
 var heading:=.746
 var p:Vector3=view.origin
 var q:=p+Basis(Vector3.UP,heading).z*13.
 bank.begin()
 qa.verify(bank.draw(event,p,q,1.92,4.,p),"runner event")
 bank.finish()
 qa.verify(copy.visible_instance_count==3,"missing custom runner")
 if copy.visible_instance_count:
  var axis:=copy.get_instance_transform(0).basis
  var phase:=fposmod((1.23-Wake.LAG[-1])/.54,1.)
  qa.verify(absf(copy.get_instance_custom_data(0).r-phase*19.)<.001,"custom stride phase")
  qa.verify(axis.is_equal_approx(Basis(Vector3.UP,heading+.38)),"custom runner heading")
 bank.begin()
 bank.cast(view.key,p,q,1.,1.23+view.row.hit,791)
 bank.finish()
 qa.verify(not copy.visible_instance_count and bank.live.wake==1,"inherited another actor")

static func equipment(qa,view)->void:
 var bank=view.world.visual.rites
 bank.bind_echo("armed",["blademaster","blade-sword"],Vector2(20.,39.),Vector2(.0,19.))
 var event:={"id":73,"key":"skill/"+view.key,"echo":"armed","radius":1.}
 var blade:MultiMesh=bank.lists["copy/armed/blade-sword"]
 var body:MultiMesh=bank.lists["copy/armed/blademaster"]
 for offset in [Vector3.ZERO,Vector3.FORWARD*67.]:
  var a:Vector3=view.origin+offset
  var b:Vector3=view.goal+offset
  bank.begin()
  bank.draw(event,a,b,1.57,3.7,a)
  bank.finish()
  var wanted:=3 if offset==Vector3.ZERO else 1
  qa.verify(body.visible_instance_count==wanted and blade.visible_instance_count==wanted,"runner detail")
  for j in body.visible_instance_count:
   qa.verify(body.get_instance_transform(j)==blade.get_instance_transform(j),"runner sword transform")
   qa.verify(body.get_instance_custom_data(j)==blade.get_instance_custom_data(j),"runner sword clock")
 bank.begin()
 bank.finish()
 qa.verify(not blade.visible_instance_count and not body.visible_instance_count,"ghost equipment remains")
