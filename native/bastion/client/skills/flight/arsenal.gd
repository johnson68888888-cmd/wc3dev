# Twin leaders, twenty-four followers, a shield, then one execution stroke with a fixed world contact.
extends RefCounted
const UP=Vector3.UP
const Plumes=preload("res://skills/flight/plumes.gd")
const Impact=preload("res://skills/impact.gd")
const Glow=preload("res://skills/filament.gd")
const CYAN=Color(.173,.613,2.83)

# The first sword is the leading spar. Four groups overlap along the wrist, the train and the shoulder.
const ROOTS=[
 Vector3(.026,.15,-.376),Vector3(1.329,1.148,-.853),Vector3(1.213,1.139,-.688),
 Vector3(1.221,1.018,-.687),Vector3(1.038,.967,-.534),Vector3(.91,.841,-.451),
 Vector3(.695,.617,-.414),Vector3(.476,.486,-.303),Vector3(.298,.307,-.273),
 Vector3(.214,.381,-.629),Vector3(.289,.471,-.74),
 Vector3(.252,.288,-.219),Vector3(.386,.548,-.131)]
const TIPS=[
 Vector3(3.769,2.719,-1.173),Vector3(4.311,2.047,-1.44),Vector3(3.719,1.591,-1.368),
 Vector3(4.083,1.112,-1.411),Vector3(3.511,.807,-1.246),Vector3(3.387,.301,-.932),
 Vector3(2.897,-.106,-.773),Vector3(2.164,-.674,-.619),Vector3(1.48,-.954,-.474),
 Vector3(2.021,2.087,-1.271),Vector3(2.936,2.602,-1.473),
 Vector3(1.871,-.169,-.132),Vector3(2.418,.269,-.19)]

static func draw(b,back:Transform3D,span:float,fx:Color,foot:Vector3)->void:
 var t:=fx.a
 var join:=smoothstep(-.73,-.28,t)*(1.-smoothstep(.28,.71,t))
 var guard:=smoothstep(-1.32,-.81,t)*(1.-smoothstep(-.68,-.21,t))
 var formation:=back.scaled_local(Vector3.ONE*span)
 var brace:=support(b,formation,fx,guard,join)
 for side in [-1.,1.]:
  for j in 13:
   var lag:=float(j)*.021
   var rise:=smoothstep(.03,.69,fx.g-lag)
   if rise<.005:continue
   var lock:=smoothstep(-.93+lag,-.428+lag*.51,t)*(1.-smoothstep(.241+lag,.91+lag,t))
   var power:=rise*(1.-smoothstep(.69,1.,lock))
   if power<.002:continue
   var fan:=sword(j,side,fx,guard,lock)
   var world:=formation*fan
   var size:=.16+.84*power
   world.origin+=world.basis.y*(.219*(1.-size)*(1.-guard))
   world.origin=back.origin+(world.origin-back.origin)*(.27+.73*smoothstep(.0,.761,fx.g))
   var tip:=world.origin-world.basis.y*(.5*size)
   if tip.y<foot.y+.42*span:
    var lift:=maxf(.0,b.floor_at(tip)+.094-tip.y)
    world.origin.y+=lift
    tip.y+=lift
   var state:=Color(fx.r,power,(j+1)*side,guard+.57*lock)
   Plumes.solid(b,"flight-steel",world.origin,world.basis.scaled_local(Vector3.ONE*size),state)
   var socket:=world.origin+world.basis.y*(lerpf(.219,.402,guard)*size)
   var thread:float=power*(1.-smoothstep(.079,.971,guard))*(1.-lock)
   if thread>.013 and (not b.distant or j<9):
    var joint:=Basis(socket-back.origin,formation.basis.y,tip-back.origin)
    b.emit("flight-ties",back.origin,joint,Color(fx.r,thread,(j+1)*side,fx.a))
    if not b.distant and brace>.039:
     var support_frame:=Basis(formation.basis.x*brace,socket-back.origin,formation.basis.z)
     b.emit("flight-clasp",back.origin,support_frame,Color(fx.r,thread,(j+1)*side,fx.b))
   if j==0:
    Glow.shine(b,tip,.53*span,(.483+.57*guard)*smoothstep(.71,.98,power),CYAN)
 if join>0.:strike(b,foot,back.basis,t,span,join)
 if t>=.0 and t<1.46:
  if b.distant:
   Impact.scorch(b,foot,1.13*span,t,Impact.SUN,1.43,b.salt)
   Impact.smoke(b,foot,1.31*span,.86*span,t,Impact.SUN,1.43,b.salt)
  else:Impact.contact(b,foot,1.13*span,t,Impact.SUN,1.43,b.salt,.84,.54)
  Impact.spray(b,foot,2.09*span,1.81*span,t,Impact.ICE,1.05,b.salt+13)

static func support(b,base:Transform3D,m:Color,guard:float,join:float)->float:
 var lift:=smoothstep(.0,.75,m.g)*(1.-smoothstep(.26,.92,guard))*(1.-join)
 if lift<.007:return .0
 for side:float in [-1.,1.]:
  var axes:=base.basis.scaled_local(Vector3(side,1.,1.))
  b.emit("flight-rail",base.origin,axes,Color(m.r,lift,m.b,m.a))
 return lift

static func sword(j:int,side:float,fx:Color,guard:float,join:float)->Transform3D:
 var leader:=float(j==0)
 var u:=float(j)/12.
 var t:=fx.r
 var air:=maxf(.0,fx.b)
 var run:=maxf(.0,-fx.b)
 var lag:float=.33*ROOTS[j].x+.127*TIPS[j].x
 var beat:=cos(t*6.9046-2.13-1.341*lag)
 var lift:=.068*sin(t*2.63-1.811*lag)+.157*air*beat
 var turn_out:=.719*run+.13*air+.083*sin(t*2.17-lag)
 var joint:Vector3=ROOTS[j].rotated(Vector3.BACK,lift*.67)
 var tip:Vector3=TIPS[j].rotated(Vector3.BACK,lift)
 tip+=Vector3(.016*cos(t*3.8+j),.033*sin(t*3.71+j*1.31),.103*cos(t*3.47-1.21*j))
 var fold:=Basis(UP,turn_out)*Basis(Vector3.BACK,.063*run)
 var mirror:=Vector3(side,1.,1.)
 var socket:=mirror*(fold*joint)
 var aim:=mirror*(fold*(tip-joint)).normalized()
 var span:=joint.distance_to(tip)
 var middle:=socket+aim*span*.5
 var cover:=Vector3(side*(.18+.97*(j%7)*.15),.47 if j<7 else -.56,1.11-.3*pow(j%7*.15,2.))
 middle=middle.lerp(cover,guard)
 var direction:=Vector3(side*.23,1. if j<7 else -1.,.01)
 aim=aim.lerp(direction,guard).normalized()
 var rally:=Vector3(side*.153,2.21,.85)
 middle=middle.lerp(rally,join)
 aim=aim.lerp(Vector3(.0,1.,.26),join).normalized()
 var turn:=align(aim,sin(2.36*t+2.6*u+side)*.312+.103*side*leader)
 var size:=lerpf(span,1.51,guard)
 return Transform3D(turn.scaled_local(Vector3(size*(1.152+.197*leader),size,size*.97)),middle)

# The tip is at local -Y. Orient the broad face towards the front, with a small independent roll.
static func align(direction:Vector3,roll:float)->Basis:
 var x:=Vector3.BACK.cross(direction).normalized()
 return Basis(x,-direction,x.cross(-direction))*Basis(Vector3.UP,roll)

static func strike(b,point:Vector3,turn:Basis,t:float,size:float,k:float)->void:
 var swing:=clampf(1.+t/.228,.0,1.)
 var arc:=swing*swing*(.321+.679*swing)
 var rise:=smoothstep(-.577,-.146,t)
 var reach:=4.46*size*(.59+.274*rise+.136*arc)
 var plane:=Basis(UP,atan2(turn.z.x,turn.z.z))
 var dir:Vector3=plane*Vector3(.251*(1.-arc),-1.,.17+.591*(1.-arc)).normalized()
 var tip:=point+UP*size*((2.286+.41*rise)*(1.-arc)+.46*smoothstep(.24,.71,t))
 var mid:=tip-dir*reach*.5
 var model:=align(dir,.12).scaled_local(Vector3(reach*1.547,reach,reach*1.136))
 Plumes.solid(b,"flight-steel",mid,model,Color(t,k,31.,1.61))
 b.emit("flight-plunge",mid,model,Color(t,k,rise,arc))
 Glow.shine(b,tip,1.12*size,.77*smoothstep(.832,1.,k),CYAN)
 Glow.line(b,mid-dir*reach*.5,tip,.31*size,t,arc,CYAN,.0,.91)
