# Animate production, gates and weapons for a horde building.
extends "res://colony/structure.gd"
static func ramp(a:float,b:float,v:float)->float:
 return smoothstep(0.,1.,clampf((v-a)/(b-a),0.,1.))

func animate(now:float)->void:
 var dt:=clampf(now-before,0.,.1) if before>=0. else 0.
 before=now
 if not good.is_empty():
  if Hall.ROWS.has(id):hall(now,dt)
  if alight:view.homes.put(id,position,0.,good.get("size",1.),now,1.-lift,now)
  if good.has("hover"):
   position.y=view.elevation(Vector2(position.x,position.z))+good.hover+.08*sin(now*1.4)
   rotation.y=now*good.turn
  return
 if not table.has(id):
  view.homes.put(id,position,0.,1.,now,1.,now)
  return
 var maker:=id[0] in ["S","B","E","F"]
 if id[0]!="D":
  var rest:=.56 if maker else .15 if id=="T04" else .35
  labour=move_toward(labour,1. if busy else rest,dt*2.3)
  spent+=dt*((1. if busy else .6) if maker else labour)
  var k:float=row.air/row.size if maker else 1.
  var off:Vector3=Vector3(row.off[0],row.off[1],row.off[2])*row.size if maker else Vector3.ZERO
  var own:=now if id in ["R04","R06"] else spent
  view.homes.put(id,position+Basis(Vector3.UP,rotation.y)*off,rotation.y,row.size*k,own,labour,now)
 elif id=="D02":gate(dt)
 elif row.has("shot"):tower(now)
 if parts.has("pane"):parts.pane.material_override.set_shader_parameter("now",now)
 if parts.has("wake"):parts.wake.visible=labour>.3
 for b in bodies:
  b.set_instance_shader_parameter("spent",spent)
  b.set_instance_shader_parameter("now",now)
  if id!="D05":b.set_instance_shader_parameter("labour",labour)

func hall(now:float,dt:float)->void:
 lift=move_toward(lift,1. if open else 0.,dt*.6)
 var turn:=Hall.swing(id,now,lift)
 for b in bodies:
  b.set_instance_shader_parameter("now",now)
  b.set_instance_shader_parameter("swing",turn)

func gate(dt:float)->void:
 lift=move_toward(lift,1. if open else 0.,dt*4.)
 parts.teeth.position.y=2.58*(.002+lift*.42)
 parts.upper.position.y=2.58*(.12+minf(.205,.42*lift))

# The rules have let go of a shot at `at`. It leaves the muzzle in the next picture.
func loose(at:float,p:Vector2)->void:
 var goal:=Vector3(p.x,view.elevation(p)+1.,p.y)
 aim=atan2(goal.x-position.x,goal.z-position.z)
 shots.append({"at":at,"hit":goal})

# Shoots at `target` as often as the camp's towers do, and keeps every shot until nothing of it is left.
func tower(now:float)->void:
 if target!=null:
  var to:Vector3=target-position
  aim=lerp_angle(aim,atan2(to.x,to.z),.12)
  if next<now-2.:next=now+1.2
  if shots.is_empty() or shots[-1].at<next:
   shots.append({"at":next,"hit":target+Vector3.UP})
 elif not lone and shots.size() and shots[-1].at>now:shots.pop_back()
 for s in shots:
  if s.at<=now and not s.has("from"):
   s.from=muzzle(now)
   s.fly=maxf(.05,Vector2(s.hit.x-s.from.x,s.hit.z-s.from.z).length()/30.)
   s.yaw=aim
   next=s.at+row.shot.rate
   fired+=1
 shots=shots.filter(func(s):return not s.has("from") or now-s.at<LASTS[id]+s.fly)
 var q:=99.
 var wait:=99.
 for s in shots:
  if s.has("from"):q=now-s.at
  else:wait=s.at-now
 if id=="D03":sting(q,wait,now)
 elif id=="D04":core(q,wait,now)
 else:arm(q,wait)
 if bone:bone.hide()
 for s in shots:
  var from:Vector3=s.get("from",muzzle(now))
  var fly:float=s.get("fly",maxf(.05,Vector2(s.hit.x-from.x,s.hit.z-from.z).length()/30.))
  view.homes.put(id,position,0.,1.,now,1.,now,[now-s.at,fly,from,s.hit])
  var p:float=(now-s.at)/fly
  if bone and p>=0. and p<1.:
   bone.show()
   var at:Vector3=from.lerp(s.hit,p)+Vector3.UP*4.*1.18*p*(1.-p)
   bone.global_transform=Transform3D(Basis(Vector3.UP,s.yaw)*Basis(Vector3.RIGHT,1.14+p*6.2),at)
   bone.set_instance_shader_parameter("labour",1.)

func tilt(q:float)->float:
 return -.168*ramp(-.09,0.,q)*(1.-ramp(.29,.72,q))+.076*ramp(.18,.32,q)*(1.-ramp(.32,.66,q))

func muzzle(now:float)->Vector3:
 var turn:=Basis(Vector3.UP,aim)
 if id=="D03":return position+NOZZLE[0]+turn*(Basis(Vector3.RIGHT,tilt(0.))*(NOZZLE[1]-NOZZLE[0]))
 if id=="D04":return position+CORE+Vector3.UP*.036*sin(now*1.64)*.6363
 return position+turn*(AXLE[0]+Basis(Vector3.RIGHT,-.151+1.68*ramp(1.53,1.97,LAUNCH))*(AXLE[1]-AXLE[0]))

func sting(q:float,wait:float,now:float)->void:
 if wait<.1:q=-wait
 var tail:Node3D=parts.sting
 tail.basis=Basis(Vector3.UP,aim)*Basis(Vector3.RIGHT,tilt(q))
 view.homes.put("sac",position+tail.position,aim,1.,now,1.,now,[q,1.,Vector3.ZERO,Vector3.ZERO])

func core(q:float,wait:float,now:float)->void:
 if wait<.09:q=-wait
 var burst:=ramp(-.08,.08,q)*(1.-ramp(.37,1.39,q))
 var node:Node3D=parts.core
 node.position.y=CORE.y+.6363*.036*sin(now*1.64)
 node.scale=Vector3.ONE*.6363*(1.+.108*burst)
 node.rotation.y=now*.46+burst*2.15
 view.homes.put("crystal",position+node.position,node.rotation.y,node.scale.x,now,1.,now,[q,1.,Vector3.ZERO,
  Vector3.ZERO])

# The arm is drawn back before the shot, lets go, rebounds and comes to rest. Then a new bone is laid on.
func arm(q:float,wait:float)->void:
 rotation.y=aim
 var u:=q+LAUNCH if wait>LAUNCH else LAUNCH-wait
 if wait<=LAUNCH and q<1.7:u=q+LAUNCH
 var drawn:=wait<=LAUNCH and q>=1.7
 var pull:=ramp(0.,1.2,u) if drawn else 1.
 var swing:=ramp(1.53,1.97,u)
 var settle:=0. if drawn else ramp(2.22,3.53,u)
 var kick:=.082*sin((u-1.97)*21.)*exp((1.97-u)*7.) if u>1.97 else 0.
 var angle:=(-.151*pull+1.68*swing+kick)*(1.-settle)
 parts.arm.basis=Basis(Vector3.RIGHT,angle)
 var stone:Node3D=parts.payload
 stone.visible=drawn or u>3.54
 stone.position=AXLE[0]+parts.arm.basis*(AXLE[1]-AXLE[0])
 stone.basis=parts.arm.basis.scaled(Vector3.ONE*(1. if drawn else maxf(.01,ramp(3.54,3.95,u))))
 for b in stone.get_children():b.set_instance_shader_parameter("labour",pull if drawn else 0.)
