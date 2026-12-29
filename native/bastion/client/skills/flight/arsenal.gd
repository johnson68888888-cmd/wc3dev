# Twin leaders, twenty-four followers, a shield, then one execution stroke with a fixed world contact.
extends RefCounted
const UP=Vector3.UP
const Impact=preload("res://skills/impact.gd")
const Glow=preload("res://skills/filament.gd")
const CYAN=Color(.16,1.69,2.81)

static func draw(b,back:Transform3D,span:float,fx:Color,foot:Vector3)->void:
 var t:=fx.a
 var join:=smoothstep(-.73,-.28,t)*(1.-smoothstep(.28,.71,t))
 var guard:=smoothstep(-1.32,-.81,t)*(1.-smoothstep(-.68,-.21,t))
 var formation:=back.scaled_local(Vector3.ONE*span)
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
   var size:=.51+.49*power
   var tip:=world.origin-world.basis.y*(.5*size)
   if tip.y<foot.y+.42*span:
    var lift:=maxf(.0,b.floor_at(tip)+.094-tip.y)
    world.origin.y+=lift
    tip.y+=lift
   var state:=Color(fx.r,power,j*side,guard+.57*lock)
   b.emit("flight-steel",world.origin,world.basis.scaled_local(Vector3.ONE*size),state)
   if j==0:
    Glow.shine(b,tip,.77*span,(.699+guard)*smoothstep(.71,.98,power),CYAN)
 if join>0.:strike(b,foot,back.basis,t,span,join)
 if t>=.0 and t<1.46:
  if b.distant:
   Impact.scorch(b,foot,1.13*span,t,Impact.SUN,1.43,b.salt)
   Impact.smoke(b,foot,1.31*span,.86*span,t,Impact.SUN,1.43,b.salt)
  else:Impact.contact(b,foot,1.13*span,t,Impact.SUN,1.43,b.salt,.84,.54)
  Impact.spray(b,foot,2.09*span,1.81*span,t,Impact.ICE,1.05,b.salt+13)

static func sword(j:int,side:float,fx:Color,guard:float,join:float)->Transform3D:
 var inner:=j>=9
 var u:=float(j-9)/3. if inner else j*.125
 var time:=fx.r
 var bob:=.059*sin(time*3.17+u*5.1+side*.69)
 var sweep:=.062*sin(time*2.53-2.35*u)+.211*maxf(.0,fx.b)*cos(time*6.9046+1.8*u)
 var wind:=maxf(-fx.b,.0)
 var a:=1.046-1.564*u+sweep+(.041 if inner else 0.)
 var aim:=Vector3(side*cos(a),sin(a),-.08-wind*1.57+.091*sin(3.44*time-1.4*j)).normalized()
 var span:=(1.926+.823*sin(u*PI)+.511*float(j==0))*(.504 if inner else 1.)
 var arc:=Vector3(side*(.248+.296*sin(PI*u)),.48-.63*u+bob,-.26-.13*u)
 if inner:arc+=Vector3(.19*side,.06,.193)
 var middle:=arc+aim*span*.56
 var cover:=Vector3(side*(.18+.97*(j%7)*.15),.47 if j<7 else -.56,1.11-.3*pow(j%7*.15,2.))
 middle=middle.lerp(cover,guard)
 var direction:=Vector3(side*.23,1. if j<7 else -1.,.01)
 aim=aim.lerp(direction,guard).normalized()
 var rally:=Vector3(side*.153,2.21,.85)
 middle=middle.lerp(rally,join)
 aim=aim.lerp(Vector3(.0,1.,.26),join).normalized()
 var turn:=align(aim,sin(2.36*time+2.6*u+side)*.36)
 var size:=lerpf(span,1.51,guard)
 return Transform3D(turn.scaled_local(Vector3(size*.727,size,size*.81)),middle)

# The tip is at local -Y. Orient the broad face towards the front, with a small independent roll.
static func align(direction:Vector3,roll:float)->Basis:
 var x:=Vector3.BACK.cross(direction).normalized()
 return Basis(x,-direction,x.cross(-direction))*Basis(Vector3.UP,roll)

static func strike(b,point:Vector3,turn:Basis,t:float,size:float,k:float)->void:
 var arc:=smoothstep(-.48,.0,t)
 var reach:=4.46*size*(.54+.46*arc)
 var plane:=Basis(UP,atan2(turn.z.x,turn.z.z))
 var dir:Vector3=plane*Vector3(.21*(1.-arc),-1.,.17+.48*(1.-arc)).normalized()
 var tip:=point+UP*size*(2.89*(1.-arc)+.46*smoothstep(.24,.71,t))
 var mid:=tip-dir*reach*.5
 var model:=align(dir,.12).scaled_local(Vector3(reach*1.547,reach,reach*1.136))
 b.emit("flight-steel",mid,model,Color(t,k,31.,1.61))
 Glow.shine(b,tip,1.76*size,2.19*smoothstep(.832,1.,k),CYAN)
 Glow.line(b,mid-dir*reach*.5,tip,.31*size,t,arc,CYAN,.0,.91)
