# Receiver reactions use the impact clock, including on reverse seeks. Each body starts on its actual floor.
extends RefCounted
const Arts=preload("res://skills/arts.gd")
const Duel=preload("res://skills/riposte.gd")
const Mirror=preload("res://skills/mirage.gd")
const Mark=preload("res://skills/inlay.gd")
const Breath=preload("res://skills/miasma.gd")
const UP=Vector3.UP

func duel(view,cast,t:float)->void:
 var guard:MeshInstance3D=cast.guard
 var age:float=t-view.row.after[-1]
 var pose:float=cast.pose("incoming",t)
 var before:=.728*(1.-smoothstep(-.341,-.009,t))
 var skid:=.082*(smoothstep(.0,.24,t)-smoothstep(.31,.568,t))
 var x:=clampf(age/Duel.LAND,.0,1.)
 var kick:=clampf((age-Duel.LAND)/.268,.0,1.)
 var slide:=1.-pow(1.-clampf((age-Duel.LAND)/.51,.0,1.),3.)
 var travel:=x*(1.467-.467*x)
 var foot:Vector3=view.goal+Vector3(3.39*travel+.631*slide+before-skid,.0,.521*travel)
 var ground:Vector3=view.bank.on_ground(foot)
 var fall:=smoothstep(.018,.701,age)
 var bounce:=4.*kick*(1.-kick)
 var tilt:=-.24*sin(PI*x)-1.751*fall+.084*bounce
 var pitch:=Basis(Vector3.RIGHT,tilt)
 var turn:=Basis(UP,-PI*.5-.482*travel-.13*slide)
 var twist:=Basis(Vector3.BACK,-.23*sin(PI*x)-.133*fall)
 var basis:=turn*pitch*twist
 var centre:=UP*.936
 var lift:=6.32*x*(1.-x)-.731*fall+.162*bounce
 guard.transform=Transform3D(basis,ground+UP*lift+centre-basis*centre)
 var shine:=exp(-absf(t)*15.)+1.271*exp(-absf(age)*11.7)
 view.roles.present(guard,pose,Vector3(1.64,1.096,.91)+Vector3(1.94,.91,.41)*shine)
 cast.marks.clear()
 cast.marks.append(view.goal+UP*.984)
 cast.marks.append(guard.transform*view.roles.at(cast.hands,pose))
 for time:float in [.0,view.row.after[0]]:
  var sword:Transform3D=cast.blade(view,"riposte",cast.pose("riposte",time),cast.body(view,time))
  cast.marks.append(Duel.meet(sword*cast.pivot,sword*view.points[-1],time))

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
  "mirage":
   reflect_hit(view,unit,at,j,t,age,t-row.after[-1])
   return
  "glaive":
   hit=pulse(age)
   at+=Vector3.RIGHT*(.212*smoothstep(.0,.18,age)*(1.-smoothstep(.21,.512,age)))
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

func reflect_hit(view,unit:MeshInstance3D,at:Vector3,j:int,t:float,age:float,end:float)->void:
 var dir:=Vector3.RIGHT.rotated(UP,Mirror.ANGLES[j])
 var outward:=Mirror.outward(view.goal,at,Vector3.RIGHT)
 var stagger:=smoothstep(.0,.064,age)-smoothstep(.131,.249,age)
 var twist:=smoothstep(.0,.09,age)-smoothstep(.133,.262,age)
 var stop:float=view.row.blade[1]
 var flight:=clampf((end-stop)/(Mirror.fall_time(j)-stop),.0,1.)
 var fall:=flight*(2.-flight)
 var slide:=smoothstep(.0,.262,end-Mirror.fall_time(j))
 var ground:Vector3=view.bank.on_ground(at+dir*.371*stagger+outward*(Mirror.THROW*fall+.261*slide))
 unit.position=ground+UP*((2.179+.42*j)*flight*(1.-flight)+.092*stagger)
 var pose:=60.+19.*fposmod(t*.437+.4*j,1.)
 if end>=0.:pose=40.+19.*smoothstep(stop,.556,end)
 var roll:=Basis(UP.cross(dir),.384*stagger)
 var yaw:=lerp_angle(-PI*.5,atan2(-outward.x,-outward.z),.76*fall)
 unit.basis=roll*Basis(UP,yaw+(.492-.262*j)*twist)
 var tone:=Vector3(1.27,1.28,1.37)+Vector3(.62,1.22,2.52)*(pulse(age)+1.57*pulse(end))
 view.roles.present(unit,pose,tone)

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
