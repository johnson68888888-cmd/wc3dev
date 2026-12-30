# Headless regression for the clock, sampled corners, disappearing actors and the actual draw caps.
extends SceneTree
const Muster=preload("res://deeds/muster.gd")
const Bank=preload("res://deeds/borrowed.gd")
const Body=preload("res://deeds/drawn_body.gd")
const Way=preload("res://deeds/father/route.gd")
const Walker=preload("res://deeds/father/returning.gd")
const Seal=preload("res://deeds/father/unsealed.gd")
const Stand=preload("res://deeds/father/stand.gd")
const BEATS=[2.05,2.25,2.75]
var failures:=0

func check(ok:bool,label:String)->void:
 if not ok:
  failures+=1
  push_error(label)

func _initialize()->void:
 path()
 echoes()
 priority()
 ashes()
 haul()
 facets()
 train()
 check(Muster.MANY==14 and Muster.FEW==4,"homecoming caps")
 check(Muster.flight(.1)==0. and Muster.flight(1.)==1.,"echo left behind then swallowed")
 check(not Walker.returned(Vector2.ZERO,Vector2.ONE,Vector2.ONE),"unmoved by rules")
 check(Walker.returned(Vector2.ZERO,Vector2.ONE,Vector2.ZERO),"returned by rules")
 check(Stand.turn(BEATS[2],.5,BEATS,1.)==0.,"twelve")
 check(Stand.turn(BEATS[1],.5,BEATS,0.)>Stand.turn(BEATS[0],.5,BEATS,0.),"hands first")
 check(Way.Pace.Book.ROWS.size()==30,"original library size")
 check(Bank.FULL==1 and Bank.CLOCKS<=3 and Bank.ECHOES<=Bank.Echoes.COPIES,"bounded casts")
 check(Seal.angle(3.,3.)==0. and Seal.angle(4.,3.)==0.,"seal stops at twelve")
 check(Seal.angle(3.,3.)-Seal.angle(2.,3.)>Seal.angle(2.,3.)-Seal.angle(1.,3.),"seal accelerates")
 var b:=Bank.new()
 b.add_child(b.dragon)
 for i in Bank.CLOCKS:
  var dial:=Bank.Reversal.new()
  dial.centre=Vector3.RIGHT*i
  b.clocks.append(dial)
 for i in Bank.CLOCKS:
  var dial:=b.clock_at(Vector3.RIGHT*i)
  check(dial==b.clocks[i],"each clock has one owner")
  dial.active=true
 check(b.clock_at(Vector3.ZERO)==null,"clock cap")
 var rows:=PackedFloat32Array()
 rows.resize(Body.ROW*2)
 rows[3]=3.
 rows[11]=5.
 rows[Body.ROW+3]=3.
 rows[Body.ROW+11]=6.
 check(Body.locate(rows,Vector2(3.,6.))==Body.ROW,"same column")
 check(Body.locate(rows,Vector2(3.,6.),1)<0,"no slack rows")
 rows[12]=41.
 rows[15]=1.
 check(Body.fresh(rows,0) and not Body.alive(rows[12]),"a lethal return follows the falling body")
 rows[12]=56.
 check(not Body.fresh(rows,0),"leave older corpses alone")
 check(maxi(Bank.ECHOES,Muster.MANY)<=Bank.Echoes.COPIES,"each effect fits its own pose batch")
 b.free()
 print("time checks failed=",failures)
 quit(1 if failures else 0)

class Street:
 var world:
  get:return self
 var rows:=PackedFloat32Array()
 func _init()->void:
  rows.resize(Body.ROW)
  rows[5]=1.
 func elevation(p:Vector2)->float:return p.x
 func batch(_k:int)->PackedFloat32Array:return rows
 func walk(one:Walker,p:Vector2)->void:
  rows[3]=p.x
  rows[7]=p.x
  rows[11]=p.y
  one.sample(self,p,true)

func echoes()->void:
 check(Bank.ECHOES==16 and Bank.FEW==4 and Walker.COPIES==2,"bounded silhouettes")
 check(Walker.STRIDE>=1.2 and Walker.SHORT==.7 and Walker.PULSE==.08,"spacing and last pulse")
 check(Way.field(-.01)==0. and Way.field(.0)==1. and Way.field(.2)==1.,"full stop starts at contact")
 check(is_equal_approx(Way.field(.275),.5) and Way.field(.35)==.0,"rim closes inwards")
 var show:=Bank.Reversal.new()
 var one:=show.walkers[0]
 one.start(Vector2.ZERO)
 one.road.add(Vector2.ZERO,Vector4.ONE)
 one.road.add(Vector2(2.,0.),Vector4.ONE)
 one.road.add(Vector2(2.,2.),Vector4.ONE)
 check(one.road.distance_left(.5)==2.,"echo uses walked distance")
 var street:=Street.new()
 one.start(Vector2.ZERO)
 one.actor.kind=0
 one.actor.who=1
 for i in 7:street.walk(one,Vector2(.1*i,0.))
 one.pin(street)
 check(one.showing==0,"short paths have no imprint")
 for i in range(7,17):
  street.walk(one,Vector2(.1*i,.0))
  check(one.showing==1 and one.stops.x==one.road.first,"one origin between .7 and 1.6 metres")
 one.pin(street)
 check(one.showing==1,"the second requires more than 1.6 metres")
 street.walk(one,Vector2(1.7,.0))
 one.pin(street)
 check(one.showing==2,"a longer way allows a second imprint")
 var due:=one.arrival(1,.5)
 var when:=Way.fraction(BEATS[0]+due,BEATS)
 check(one.road.at(when).is_equal_approx(one.road.places[one.stops.y]),"pulse ends at the passing body")
 check(is_equal_approx(one.arrival(0,.5),.7),"origin stays through the last step")
 one.start(Vector2.ZERO)
 one.actor.kind=0
 one.actor.who=1
 for i in 31:street.walk(one,Vector2(.1*i,.0))
 check(one.showing==2,"two traces per walker")
 var a:=one.road.places[one.stops[0]]
 var b:=one.road.places[one.stops[1]]
 check(a.distance_to(b)>=Walker.STRIDE and is_equal_approx(one.heights[1],b.x),"spaced imprints follow slope")
 street.walk(one,Vector2(.2,.1))
 one.pin(street)
 check(one.showing==0,"a folded track ending near the start leaves no ink")
 check(Bank.Haul.Chains.FORGED==1.4,"forged links")
 check(Bank.Haul.Barb.FLUKES>1,"visible hook on both axes")

class Imprints:
 var smoke:
  get:return self
 var index:=0
 var count:=0
 var owners:=PackedInt32Array()
 func show(_b,k:int,_p:Vector3,_frame:Vector4,_dye:Color,_code:Color)->void:
  count+=1
  owners.append(k)

func priority()->void:
 var bank:=Imprints.new()
 var cast:=Bank.Reversal.new()
 cast.returning=true
 for i in 14:
  var walker:=cast.walkers[i]
  cast.marked[i]=walker
  walker.actor.kind=i
  walker.actor.who=i+1
  walker.showing=Walker.COPIES
  walker.stops=Vector2i(0,1)
 cast.imprint(bank,Bank.ECHOES,false)
 check(bank.count==16,"shared silhouette cap")
 for i in cast.marked.size():check(bank.owners[i]==i,"every victim before seconds")

class Afterimage extends Imprints:
 var world:
  get:return self
 var cam:
  get:return self
 var transform:=Transform3D.IDENTITY
 var position:=Vector3.ZERO
 var progress:=Vector3.ZERO
 var frame:=1
 var salt:=0
 var distant:=false
 var held:=false
 func culled(_at:Vector3,_r:float)->bool:return true

func ashes()->void:
 var bank:=Afterimage.new()
 var cast:=Bank.Reversal.new()
 cast.centre=Vector3.ZERO
 cast.beats=BEATS.duplicate()
 cast.date=1
 cast.returning=true
 cast.marked[0]=cast.walkers[0]
 cast.drawn=0
 cast.copies=1
 var row:=PackedFloat32Array()
 row.resize(cast.SIZE)
 row[5]=BEATS[2]+Walker.SMOKE*.5
 cast.draw(bank,row,0,false)
 check(bank.held and bank.count==1 and bank.progress.x>.7,"ink keeps rising after the return")
 row[5]=BEATS[2]+Walker.SMOKE+Way.EPS
 bank.count=0
 cast.draw(bank,row,0,false)
 check(bank.count==0 and cast.marked.is_empty(),"no smoke left after dispersal")

func path()->void:
 var route:=Way.new()
 var home:=Vector2.ZERO
 var bend:=Vector2(2.,0.)
 var start:=Vector2(2.,4.)
 for p in [home,bend,bend,start]:route.add(p,Vector4.ZERO)
 check(route.at(0.)==start and route.at(1.)==home,"exact endpoints")
 check(route.at(2./3.).is_equal_approx(bend),"recorded corner")
 check(route.at(Way.fraction(BEATS[0],BEATS))==start,"no jump at contact")
 check(route.at(Way.fraction(BEATS[1],BEATS))==start,"still until pull")
 var last:=0.
 var speed:=0.
 for i in range(1,101):
  var t:=lerpf(BEATS[1],BEATS[2],i*.01)
  var p:=route.at(Way.fraction(t,BEATS))
  var dist:=start.x-p.x+start.y-p.y
  check(dist-last>=speed-.00001,"accelerating along the path")
  speed=dist-last
  last=dist
 check(route.at(Way.fraction(BEATS[2],BEATS))==home,"true place at 2.75")
 for i in Way.SIZE:route.add(Vector2(i,1.),Vector4.ZERO)
 check(route.count==Way.SIZE and route.at(1.)==Vector2.DOWN,"ring wraps")
 check(route.at(.5).is_equal_approx(Vector2((Way.SIZE-1)*.5,1.)),"wrapped distance lookup")

func haul()->void:
 var hook:=Bank.Haul.new()
 hook.start(7,1.3,.8)
 check(hook.beats[0]==1.3 and hook.beats[2]<2.1,"haul within actual stop")
 check(Bank.Haul.fraction(1.3,hook.beats)==.0,"hook bites before pulling")
 check(is_equal_approx(Bank.Haul.fraction(hook.beats[2],hook.beats),1.),"links part after arrival")
 var p:=Vector2(8.,.0)
 check(not Bank.Haul.hauled(p,p,Vector2.ZERO,2.3),"firm")
 check(not Bank.Haul.hauled(p,p+Vector2.UP,Vector2.ZERO,2.3),"other blow")
 check(Bank.Haul.hauled(p,p*.75,Vector2.ZERO,2.3),"wall shortens haul")
 check(Bank.Haul.MAXIMUM*Bank.Haul.LINKS<1520 and Bank.Haul.FEW<Bank.Haul.LINKS,"bounded links")
 hook.burst=0.
 check(not hook.scatter(null,Bank.Haul.COOL) and hook.owner<0,"no links after cooling")

func train()->void:
 var points:=[]
 for i in Bank.Clock.WHEELS.size():points.append(Bank.Clock.pivot(i))
 var work:=Bank.Fracture.Hands.new()
 work.bridge(true,points)
 var joints:={}
 for surface in work.coat:joints[int(surface.y)]=true
 check(joints.size()==9 and joints.has(8),"fixed bridge, six moving wheels and two driven hands")

func facets()->void:
 var shell:=Bank.Parts.Shards.new()
 shell.make(true)
 var parts:={}
 var red:=false
 for surface in shell.coat:
  parts[int(surface.y)]=true
  if surface.x==shell.RUBY:red=true
  if surface.x in [shell.LUME,shell.INK]:
   check(false,"no enamel or blue marks")
   break
 check(red and parts.size()==Bank.Clock.PIECES,"ruby and every dial piece")
 var solid:=Bank.Fracture.new()
 solid.make(true)
 check(shell.vertices.size()>solid.vertices.size(),"closed cross sections")
 var cuts:={}
 for surface in shell.coat:
  if surface.x==shell.CUT:cuts[int(surface.y)]=true
 check(cuts.size()==parts.size(),"every piece has a cut edge")
