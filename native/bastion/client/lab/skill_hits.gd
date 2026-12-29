# Receiver reactions use the impact clock, including on reverse seeks. Each body starts on its actual floor.
extends RefCounted
const Arts=preload("res://skills/arts.gd")
const Mark=preload("res://skills/inlay.gd")
const Breath=preload("res://skills/miasma.gd")
const UP=Vector3.UP

func duel(view,cast,t:float)->void:
 var guard:MeshInstance3D=cast.guard
 var break_time:float=t-view.row.after[0]
 var age:float=t-view.row.after[-1]
 var arc:=clampf(age/.776,.0,1.)
 var flight:=smoothstep(.0,1.,arc)
 var pose:=20.+7.*smoothstep(-.56,.0,t)+12.*smoothstep(.04,.55,break_time)
 if age>0.:pose=40.+19.*smoothstep(.0,.93,age)
 var foot:Vector3=view.goal+Vector3(2.934,.0,.528)*flight
 guard.position=view.bank.on_ground(foot)+UP*(4.39*arc*(1.-arc))
 guard.rotation=Vector3(-.382*sin(arc*PI),-PI*.5-.62*flight,.078*sin(arc*PI))
 var shine:=exp(-absf(t)*15.)+1.271*exp(-absf(age)*11.7)
 view.roles.present(guard,pose,Vector3(1.63,1.09,.91)+Vector3(1.94,.91,.41)*shine)
 cast.marks.clear()
 cast.marks.append(view.goal+UP*.984)
 cast.marks.append(guard.transform*view.roles.at(view.grips,pose))

func draw_at(view,cast,j:int,t:float)->void:
 var unit:MeshInstance3D=view.targets[j]
 var at:Vector3=cast.marks[j]-UP*cast.height(view.key)
 var age:=t-Arts.beat(view.row,j)
 var row:Dictionary=view.row
 var hit:=.0
 var death:=-1.
 var dir:=Arts.Motion.direction(view.goal,at)
 var height:=.0
 var roll:=.0
 match view.key:
  "banner":
   muster(view,j,at,t)
   return
  "mirage","glaive":
   hit=pulse(age)
   if view.key=="mirage":
    death=t-row.after[-1]
    if not j:dir=Vector3.RIGHT
    hit+=pulse(death)
   else:dir=Vector3.RIGHT
   at+=dir*(.212*smoothstep(.0,.18,age)*(1.-smoothstep(.21,.512,age))+.793*smoothstep(.0,.441,death))
  "brand":
   death=t-row.after[-1]
   for i in 3:hit+=pulse(t-Arts.beat(row,i))
   hit+=pulse(death)
   Mark.paint(unit,1,t,smoothstep(-.12,1.1,t)*(1.-smoothstep(.0,.841,death)),hit)
  "miasma":
   age=t-Breath.splash_time(view.goal,at,row.radius)
   death=t-row.after[-1]-.202*j
   hit=smoothstep(.0,.217,age)*(.69+.291*cos(15.*age))*(1.-smoothstep(.0,.615,death))
   Mark.paint(unit,2,t,smoothstep(.0,.827,age)*(1.-smoothstep(.62,1.98,death)),hit)
   height=-.264*smoothstep(.24,1.57,death)
  "salvo":
   death=age
   var v:=clampf(age/(.96+.11*j),.0,1.)
   height=(7.58+1.42*j)*v*(1.-v)
   hit=pulse(age)
   at+=dir*view.row.radius*.94*(2.-v)*v
   roll=sin(v*PI)*(.428 if j%2 else -.54)
 victim(view,unit,at,height,hit,roll,t,j,death)

func victim(view,unit:MeshInstance3D,at:Vector3,h:float,hit:float,roll:float,t:float,j:int,death:float)->void:
 var pose:=60.+19.*fposmod(t*.437+.4*j,1.)
 if death>=0.:pose=40.+19.*smoothstep(.0,.964,death)
 unit.position=view.bank.on_ground(at)+UP*h
 unit.rotation=Vector3(-.19*hit,-1.57,.074*hit+roll)
 view.roles.present(unit,pose,Vector3.ONE*1.269+Vector3(1.411,.693,.336)*hit)

func pulse(age:float)->float:
 return exp(-age*6.353) if age>=0. else .0

func muster(view,j:int,at:Vector3,t:float)->void:
 var man:MeshInstance3D=view.roles.allies[j]
 var age:float=t-view.row.after[j]
 var turn:=smoothstep(-.24,.31,age)
 man.position=at
 man.rotation=Vector3(-.071*pulse(age),.207+turn*1.203,0.)
 var pose:=60.+19.*fposmod(t*.371+.32*j,1.)
 if age>=0.:pose=20.+19.*smoothstep(.0,1.29,age)
 view.roles.present(man,pose,Vector3.ONE*1.24+Vector3(1.94,1.11,.397)*pulse(age)*2.)
