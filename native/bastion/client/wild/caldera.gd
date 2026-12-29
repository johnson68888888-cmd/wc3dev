# 焚山之主: black rock over melt. The furnaces on his shoulders burn, and the ground under him
# softens and cools behind him. His blows open that ground: a trench, three stones out of the sky, a whole field of vents.
extends RefCounted
const Kit=preload("res://wild/kit.gd")
const Hero=Kit.Hero
const Rain=Kit.Rain
const Ground=Kit.Ground
const Impact=preload("res://skills/impact.gd")
const Blade=preload("res://hero/blade/blade.gd")
const UP=Vector3.UP
const GLOW=Color("#ff7a2a")
const SOOT=Color(.05,.043,.04,.34)
const EARTH=Color(.13,.09,.06,.4)
## Where his soles stand, in shares of his height: right of him, ahead of him.
const SOLES=[Vector2(.12,.17),Vector2(-.2,-.1)]
## Bearing, share of the reach, metres of height of the vents of the eruption.
const VENTS=[[.35,.5,8.5],[1.5,.74,5.2],[2.25,.42,6.4],[3.3,.8,7.2],[4.05,.5,4.6],[4.9,.7,9.2],[5.75,.84,5.6]]

## `points`: fist, claw, heart, both shoulders.
static func stand(b,host,a:Dictionary,points:PackedVector3Array,p:Vector3,axes:Basis,way:Vector3,now:float)->void:
 var id:int=a.id
 var k:=1. if a.active else .5
 var power:=1. if a.slot>=0 else 0.
 var m:=Kit.walk(b,id,p,way,b.world.rules.wild.heat.radius,2.1,now)
 var still:=smoothstep(0.,1.6,now-m.since)
 ground(b,m,k,now,b.world.rules.wild.heat.radius)
 for i in 2:
  var foot:Vector3=p+axes*Vector3(SOLES[i].x,0.,SOLES[i].y)
  Kit.soft(b,b.on_ground(foot),1.25,1.15*k,still,now,id+7*i+3,false,1.,0.,.62*k)
 if points.size()<5:return
 for i in 2:
  var at:=points[3+i]
  # One tall fire with a body in each furnace, and tongues that lick round it.
  Hero.pyre(b,at-UP*.35,.55,2.1+1.1*power+.2*sin(now*2.3+i*2.),(.5+.2*power)*k,now,id+i*13)
  Kit.vent(b,at,.55,1.5+.8*power,k,now,id+i,way)
  Kit.drift(b,Kit.EMBER,at,.7,3.4+power,k,now,id+11*i,way)
  if not b.distant:Kit.fume(b,at+UP*1.3,1.05,2.8,3.2,3,now,id+i*31,SOOT,way)
 for i in 2:
  Kit.vent(b,points[i],.34,1.+.7*power,.85*k,now,id+5+i,way)
  Kit.drift(b,Kit.EMBER,points[i],.4,1.2+power,.8*k,now,id+20+i,way)
 if not b.distant:Kit.put(b,"shimmer",points[2]+UP*3.6,Vector3(2.6,2.7,1.),Color(k,fposmod(now,600.),id%31,0.))
 host.lamp(points[2]+axes.z.normalized()*1.4,GLOW,6.5,(2.1+.3*sin(now*5.1)+.2*sin(now*12.7)+1.6*power)*k)
 host.lamp(p,GLOW,7.,(1.7+.25*sin(now*3.7+1.))*k)

## One sheet of burning rock over all of it, read from the map. Low fires stand where the heat comes out.
## Spots of soil within his heat: they crack and smoulder, the outer ones burn. What he left goes on cooling.
static func ground(b,m:Dictionary,k:float,now:float,reach:=0.)->void:
 var spots:Dictionary=m.spots
 Kit.put(b,"scorch",b.on_ground(m.p),Vector3(18.,1.,18.),Color(k,fposmod(now,600.),reach,0.))
 for key in spots:
  var row:Array=spots[key]
  var v:=Kit.dice(b,key.x*13+key.y*41)
  var there:=Kit.alive(row,now)
  var hot:=there*(1.-smoothstep(0.,1.4,now-row[2]))
  # He breathes: the heat goes out from under him in slow waves.
  var wave:=.8+.2*sin(now*1.9-row[3]*4.2)
  # It smoulders inside and burns towards the edge, in drifting clumps, never as an even hedge.
  var burns:float=.44 if row[3]<.64 else .66 if row[3]<.8 else .92
  Kit.mark(key,0,burns*wave*hot*k,there)
  var fire:float=(burns-.5)*2.*hot*k
  if fire<.05 or v.w>.8:continue
  var at:Vector3=row[0]
  var clump:=.5+.5*sin(at.x*.9+now*.5)*sin(at.z*.8-now*.37)
  var high:=fire*(.7+1.9*v.z*v.z)*(.3+clump)*(.78+.22*sin(now*(3.1+v.w*2.3)+key.x*7.+key.y))
  if high>.06:Hero.pyre(b,at-UP*.12,.42+.36*high,.24+1.1*high,.35+.5*fire,now+v.x*9.,posmod(key.x*5+key.y*3,97))
 for f in m.feet:
  var age:float=now-f[1]
  Kit.soft(b,f[0],1.05,1.2*exp(-age*.75),smoothstep(0.,.15,age)*(1.-smoothstep(3.6,6.,age)),now,int(f[1]*20.),false,1.,0.,.7*exp(-age))

static func leave(b,m:Dictionary,now:float)->void:ground(b,m,1.,now)

## 裂地熔脊. `t` counts from the fist in the ground.
static func rift(b,host,p:Vector3,axis:Basis,duration:float,t:float,id:int,now:float)->void:
 var w:Dictionary=b.world.rules.wild
 var f:Dictionary=w.rift
 var long:float=f.length*w.scale
 var half:float=f.halfWidth*w.scale
 var wave:float=f.travel*duration
 var head:Vector3=p+axis.x*f.x*w.scale+axis.z*f.z*w.scale
 b.tint=Color(Kit.MELT,fposmod(now,600.),1.45,.42)
 b.emit("rent",head+axis.z*long*.5,axis.scaled_local(Vector3(half,1.,long*.5)),Color(t,wave,3.05,id%89))
 b.tint=Color.WHITE
 if t<0.:
  var u:=clampf(1.+t/1.45,0.,1.)
  # Grit shakes loose and embers find their way out where it is going to break.
  for i in 4:
   var share:=(i+.5)/4.
   if share<u:Kit.drift(b,Kit.EMBER,b.on_ground(head+axis.z*long*share)+UP*.1,half*.8,1.1,(u-share)*1.6,now,id+i*3)
  Hero.motes(b,0,head+UP*7.,3.4,3.4,t+1.45,1.45,id,Color(2.2,.8,.16,1.4))
  host.lamp(head+axis.z*long*.4,GLOW,7.,2.4*u*u)
  return
 Ground.borrow(b)
 # Turf and paving heave up along both lips, big plates at the trench and splinters behind them.
 for i in 44:
  var v:=Kit.dice(b,id+i*5)
  var x:=Kit.dice(b,id*3+i*11)
  var u:=(i/2+.2+.6*v.z)/22.
  var side:=1. if i%2==0 else -1.
  var outer:bool=i%4>1
  var own:=t-u*wave-(.05 if outer else 0.)
  var open:=Ground.swing(own,1.05+.4*v.w,.7)
  if open<.004:continue
  var size:=(.62 if outer else 1.05)*(.65+.6*x.w)*(1.-.35*u)
  var off:=side*(half*(.92 if outer else .5)+.25*x.z)
  var rest:Vector3=b.on_ground(head+axis.z*u*long+axis.x*off)
  var away3:=(axis.x*side+axis.z*(x.x*.5)).normalized()
  var hop:=1.1*own*(1.-own/.26) if own<.26 else 0.
  Ground.lift(b,rest,Vector2(away3.x,away3.z),Vector2(size*1.15,size),.16+.2*size,(.5+.42*x.z)*open,hop,id+i*7,1.1*exp(-1.3*own))
 b.tint=Color.WHITE
 for i in 9:
  var v:=Kit.dice(b,id+i*17)
  var u:=(i+.3+.5*v.z)/9.
  var own:=t-u*wave
  if own<=0.:continue
  var at:Vector3=b.on_ground(head+axis.z*u*long)
  # The first gush stands high and drops back, a low fire goes on in the trench.
  var gush:=smoothstep(0.,.1,own)*(1.-smoothstep(.16,.62,own))
  var low:=smoothstep(.2,.6,own)*(1.-smoothstep(1.3+.5*v.w,2.3+.4*v.w,own))
  Hero.pyre(b,at,.75+.35*v.w,(1.6+1.5*v.z)*gush+(.55+.5*v.w)*low,maxf(gush*.85,low*.62),t,id+i*7)
  if i%2==0:
   Hero.blast(b,at,1.15+.5*v.z,.95,own,.4,id+i*13,Color(.08,.06,.046,.45),.95)
   Kit.lumps(b,at,2.6+1.4*v.w,1.3+1.6*v.z,own,4,.26,id+i*31,1.2)
   Kit.drift(b,Kit.BURST,at,1.5,1.5+.5*v.z,1.,own,id+i*3)
  Hero.blast(b,at+axis.x*(half*(.8 if i%2==0 else -.8)),1.3+.7*v.w,0.,own-.03,1.1+.5*v.z,id+i*9,EARTH,.62)
  if i%4==0:host.lamp(at,GLOW,7.5,4.5*exp(-3.2*own)+1.2*low)
  if i%3==0:Impact.spray(b,at,2.3,2.4,own,Impact.SUN,1.,id+i)
 Ground.crumbs(b,head+axis.z*long*.5,long*.42,t-.08,40,1.25,1.3)

## 陨火连珠: the stones are seen coming, all three strike as the arm comes down.
const PACE=34.
static func shower(b,host,p:Vector3,axis:Basis,duration:float,t:float,id:int,now:float)->void:
 var w:Dictionary=b.world.rules.wild
 var d:Dictionary=w.bolide
 var r:float=d.radius*w.scale
 var salt:int=b.salt
 for i in w.targets.size():
  var gap:float=t-i*d.delay*duration
  var early:float=duration*(d.first-d.warning)
  if gap< -duration*d.warning:continue
  var x:Array=w.targets[i]
  var at:Vector3=b.on_ground(p+(axis.x*x[0]+axis.z*x[1])*w.scale)
  var seed:int=id+i*37
  b.salt=posmod(salt+i*131,65521)
  var way:=(Rain.FALL+Vector3(.12*(i-1),0.,.1*(1-i))).normalized()
  var rho:=.86+.16*Kit.dice(b,seed).w
  if gap<0.:
   var u:=clampf(1.+gap/(duration*d.warning),0.,1.)
   # The soil under each of them reddens and cracks from the middle, and gives off sparks.
   Kit.soft(b,at,r*1.02,.3+.4*u*u,smoothstep(0.,.7,u),now,seed,false,.55*smoothstep(.2,.8,u),smoothstep(.05,.3,u)*(.6+.4*u))
   Kit.drift(b,Kit.EMBER,at+UP*.1,r*.8,1.7,u,now,seed)
   var far:=-gap*PACE
   if far<30.:
    var where:=Rain.on_way(at+UP*rho*.4,way,far)
    var enter:=smoothstep(30.,24.,far)
    Rain.rock(b,where[0],where[1],rho*enter,t*(4.+i),1.15,1.,seed+3)
    Rain.tail(b,where[0],where[1],rho*(.5+.5*enter),PACE,0.,12.*(.3+.7*enter),1.,1.1,seed)
   host.lamp(at+UP*maxf(0.,1.5-gap*5.),GLOW,r*2.6,1.1*u+5.*smoothstep(-.35,0.,gap))
   continue
  if gap<.5:Rain.tail(b,at,way,rho,PACE,gap,11.,.8,.8,seed)
  Rain.strike(b,at,r,gap,2.2)
  Rain.crash(b,at,r,gap+Rain.LAND)
  Ground.heave(b,at,r,seed*.69,gap,18,.85,30.,.9,.6,1.)
  for j in 2:Kit.drift(b,Kit.BURST,at,r*.8,1.7+.7*j,1.,gap-.02*j,seed+j)
  Kit.soft(b,at,r*1.1,1.35*exp(-gap*.6),1.-smoothstep(1.7,2.7,gap),now,seed,false,1.,0.,.95*exp(-gap*.7))
  for j in 3:
   var v:=Kit.dice(b,seed+j*19)
   var spot:Vector3=b.on_ground(at+Vector3(v.x,0.,v.y)*r*(.25+.4*v.z))
   var k:=smoothstep(.1,.35,gap)*(1.-smoothstep(1.1+.5*v.w,1.9+.5*v.w,gap))
   Hero.pyre(b,spot,.7+.4*v.w,1.+.8*v.z,k*.62,t+j,seed+j*7)
  host.lamp(at,GLOW,r*3.,5.5*exp(-4.5*gap)+1.3*(1.-smoothstep(.8,2.,gap)))
 b.salt=salt

## How full his chest is, and the beat of it: each sooner and stronger than the last, the fourth is the release.
static func charge(t:float)->float:return clampf(1.+t/1.15,0.,1.)
static func throb(c:float)->float:return pow(sin(PI*(1.5*c+2.*c*c)),2.)*(.35+.65*c)

## The floor is dragged in to him with every beat: plates tilt up towards him as the heat runs back under them.
static func shrink(b,p:Vector3,r:float,c:float,pull:float,front:float,id:int)->void:
 Ground.borrow(b)
 var n:=26 if b.distant else 54
 for i in n:
  var v:=Kit.dice(b,id+i*9+2)
  var share:=.2+.74*sqrt((i+.5)/n)
  var turn:=i*2.4+.5*v.w
  var out:=Vector3(sin(turn),0.,cos(turn))
  var near:=exp(-pow((share-front)*3.4,2.))
  var tip:=(.1*c+.42*near*pull)*smoothstep(.02,.2,c)*(.7+.6*v.z)
  if tip<.012:continue
  var size:=.55+.75*v.w*v.w
  Ground.lift(b,b.on_ground(p+out*share*r),Vector2(-out.x,-out.z),Vector2(size*1.2,size),.2+.12*size,tip,.1*near*pull,id+i*7,.9*c*near,-out*pull*c*(.35+.5*v.z))
 b.tint=Color.WHITE

## 火山喷发: the floor and the heat are sucked in beat by beat until his chest is full, then all of it goes at once.
static func erupt(b,host,p:Vector3,heart:Vector3,duration:float,t:float,id:int,now:float)->void:
 var w:Dictionary=b.world.rules.wild
 var r:float=w.scale*w.nova.radius
 var wave:float=duration*w.nova.travel
 var pace:=r/wave
 if t<0.:
  var u:=clampf(1.+t/1.55,0.,1.)
  # Glowing cracks run out to the very rim, then are sucked back to him again and again, brighter the closer they are.
  var full:=charge(t)
  var pull:=throb(full)
  var front:=1.04*clampf((t+1.65)/.5,0.,1.)*(1.-.8*pull)
  var heat:=.32+.3*u+.75*pull
  Kit.soft(b,p,r,heat+.25,front,now,id,true,.8*smoothstep(0.,.5,u),smoothstep(.2,.4,u)*(1.-pull))
  Kit.soft(b,p,r*(.3+.12*full),.5+1.*full+.4*pull,smoothstep(.1,.6,full),now,id+1,false,1.,0.,full*(.5+.5*pull))
  shrink(b,p,r,full,pull,front,id)
  # Dust is dragged in along the floor.
  for i in 10 if b.distant else 20:
   var v:=Kit.dice(b,id+i*15+8)
   var way:=fposmod(t*(1.1+.5*v.w)+v.z,1.)
   var turn:=i*2.4+way*way*1.3
   Hero.blast(b,b.on_ground(p+Vector3(sin(turn),0.,cos(turn))*r*(1.-.8*way*way)),.8+.7*v.w,0.,.12+way*.8,1.,id+i*9,Color(EARTH,.5*full),.5)
  # Loose stone lifts off and is dragged in.
  for i in 36 if b.distant else 90:
   var v:=Kit.dice(b,id+i*3)
   var own:=clampf((u-.45*v.z)/.55,0.,1.)
   if own<=0.:continue
   var turn:=i*2.4+own*own*own*1.4
   var far:=r*(.18+.76*sqrt(v.w))*(1.-.5*own*own*own)*(1.-.16*pull)
   var at:Vector3=b.on_ground(p+Vector3(sin(turn),0.,cos(turn))*far)
   var size:=(.13+.44*pow(Kit.dice(b,id+i*5+1).w,2.5))*smoothstep(0.,.2,own)
   at.y+=pow(own,1.7)*(.5+2.2*v.w)+.05*sin(t*55.+i)*(1.-own)
   Rain.rock(b,at,UP,size,own*own*6.,.9*own,0.,id+i,true)
  Hero.motes(b,0,heart,r*.62,r*.62,t+1.55,1.6,id,Color(2.4,.85,.16,1.7))
  Hero.motes(b,0,heart,r*.35,r*.35,t+.9,.92,id+9,Color(2.6,1.1,.26,1.4))
  for i in 3:Kit.vent(b,heart+Vector3(sin(i*2.1+t*3.),-.3,cos(i*2.1+t*3.))*.8,.5,.9+1.9*u*u,u,now,id+i)
  host.lamp(heart,GLOW,9.+4.*u,1.+7.*u*u*(.5+.5*pull))
  host.lamp(p,GLOW,r*(1.-.5*pull),2.6*u*u+3.*pull)
  return
 if t<.08:b.world.jolt(Vector2(p.x,p.z),.85)
 var cool:=exp(-t*.8)
 var gone:=1.-smoothstep(2.1,3.,t)
 Kit.soft(b,p,r,1.35*cool,gone,now,id,true,1.,.7*cool,.5*cool)
 Ground.heave(b,p,r*.97,id*.69,t,40 if b.distant else 80,1.02,pace,1.15,.8,1.3)
 # A breaker of melt runs to the rim, a second one stands up behind it, and the slabs it tore out fly over both.
 var out:=clampf(t/wave,0.,1.)
 Kit.surge(b,p,1.+(r-2.1)*out,3.9,1.9,t,Vector3(.16,.4,.5),now,id+3)
 Kit.surge(b,p,.6+r*.52*clampf((t-.05)/wave,0.,1.),2.7,1.1,t-.05,Vector3(.2,.3,.45),now,id+17)
 var slabs:=40 if b.distant else 84
 for i in slabs:
  var v:=Kit.dice(b,id+i*21+6)
  var w2:=Kit.dice(b,id*3+i*17)
  var share:=.17+.8*sqrt((i+.5)/slabs)
  var turn:=i*2.39996
  var way:=Vector3(sin(turn),0.,cos(turn))
  var own:=t-share*wave
  if own<=0.:continue
  var size:=.36+.82*v.w*v.w
  Ground.fling(b,b.on_ground(p+way*share*r),way,Vector2(size*(1.+.3*w2.w),size),.2+.2*size,5.2+5.6*w2.z,.6+1.7*w2.w,own,id+i,.45*exp(-.9*own),smoothstep(1.45+.4*v.z,2.1+.4*v.z,own))
 Hero.blast(b,p,4.4,1.15,t,.6,id,Color(.07,.055,.045,.5),1.)
 for i in VENTS.size():
  var row:Array=VENTS[i]
  var at:=vent_at(b,p,i,r)
  var own:float=t-row[1]*wave
  if own<=0.:continue
  var v:=Kit.dice(b,id+i*23)
  # A jet stands, hangs for a moment and drops back into its hole, where it goes on burning low.
  var jet:=smoothstep(0.,.16,own)*(1.-smoothstep(.42,1.05,own))
  var low:=smoothstep(.6,1.,own)*(1.-smoothstep(1.7+.5*v.w,2.7+.3*v.w,own))
  Kit.surge(b,at,.34+row[2]*.035,row[2],row[2]*.17,own,Vector3(.2,.32,.62),now,id+i*9)
  Hero.pyre(b,at,1.2,1.1+row[2]*.12*jet+.5*low,maxf(jet*.5,low*.62),t,id+i*7)
  # Melt thrown up in drops: a fast thin jet, a slower wide one, and what comes after.
  for j in 3:Kit.drift(b,Kit.BURST,at,.75+.55*j,sqrt(row[2])*(1.05-.2*j),1.,own-.09*j,id+i*7+j)
  Kit.vent(b,at,.75,row[2]*.5,jet,now,id+i)
  Hero.blast(b,at,2.1+.12*row[2],1.05,own,.55,id+i*17,Color(.075,.058,.046,.5),1.)
  Kit.lumps(b,at,row[2]*.62,row[2]*.6,own,6,.4,id+i*41,1.3)
  Kit.soft(b,at,2.1,1.5*exp(-own*.6),smoothstep(0.,.15,own)*gone,now,id+i,false,1.,0.,1.1*exp(-own*.5))
  Impact.spray(b,at,3.4,row[2]*.7,own,Impact.SUN,1.3,id+i)
  if i<4:host.lamp(at,GLOW,9.,5.5*exp(-2.6*own)+1.2*low)
 host.lamp(p,GLOW,r*1.2,6.*exp(-3.*t))
 # Fires that take hold between the vents, and the dust the wave drives out in front of it.
 for i in 16 if b.distant else 30:
  var v:=Kit.dice(b,id+i*13+5)
  var share:=.2+.76*sqrt(v.z)
  var own:=t-share*wave-.04
  if own<=0.:continue
  var turn:=i*2.4+v.w
  var at:Vector3=b.on_ground(p+Vector3(sin(turn),0.,cos(turn))*share*r)
  var k:=smoothstep(0.,.18,own)*(1.-smoothstep(.8+.9*v.w,1.7+1.*v.w,own))
  Kit.vent(b,at,.55+.5*v.w,.9+2.*v.z*exp(-own*1.4),k,now,id+i*3)
  if i%2==0:Hero.blast(b,at,1.5+1.1*v.w,0.,own,1.3+.5*v.z,id+i*9,EARTH,.7)
 Hero.skirt(b,p,r*.8,r*1.16,t-wave*.8,1.5,18,2.2,EARTH,id)
 Kit.drift(b,Kit.ASH,p+UP*.5,r*.8,7.,smoothstep(.3,.8,t)*(1.-smoothstep(2.4,3.,t)),now,id+3)
 Kit.drift(b,Kit.EMBER,p,r*.7,5.,smoothstep(.1,.4,t)*(1.-smoothstep(2.,2.9,t)),now,id+4)

static func vent_at(b,p:Vector3,i:int,r:float)->Vector3:
 var row:Array=VENTS[i]
 return b.on_ground(p+Vector3(sin(row[0]),0.,cos(row[0]))*row[1]*r)
