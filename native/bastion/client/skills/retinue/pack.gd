# Hooves bear weight, the paired cats commit to one target, and foxfire launches from the ends of the actual tails.
extends "res://skills/retinue/company.gd"
const Edge=preload("res://skills/edge_track.gd")
const FROST=Color(.123,.711,2.37)
const BLAZE=Color(2.68,.376,.063)

static func ram_path(p:Vector3,q:Vector3,t:float)->Vector3:
 var d:=Motion.direction(p,q)
 var recoil:=window(t,-1.43,-.856,-.812,-.319)
 var u:=clampf((t+.792)/.792,.0,1.)
 var home:=smoothstep(.477,1.57,t)
 var slide:=1.-exp(-maxf(.0,t-.057)*4.76)
 var force:=q-d*1.936
 var start:=p+d*.733+d.cross(UP)*1.12
 return start.lerp(force,u*(.4+.6*u))-d*.478*recoil+d*slide*1.773-d*home*3.869

static func ram(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var d:=Motion.direction(p,q)
 var turn:=smoothstep(.351,.849,t)+smoothstep(1.041,1.682,t)
 var dir:=d.rotated(UP,PI*turn)
 var pos:Vector3=b.on_ground(ram_path(p,q,t))
 var root:=face(pos,dir,1.)
 var k:=life("bastion",t,.753)
 var attack:=window(t,-.438,-.101,.019,.36)
 var at:=clampf(1.+t/.571,.0,1.)
 var action:="Attack"
 var phase:=.06+.486*at
 if t<-.897:
  action="Arrive"
  phase=smoothstep(-1.737,-.911,t)
 elif t>=-.897 and t<-.143 or t>.391 and t<1.438:
  action="Walk"
  var path_time:=maxf(.0,t+.897)
  phase=fposmod(path_time*(2.437 if t<.0 else 1.376),1.)
 elif t>=0.:phase=.546+.454*smoothstep(.066,.426,t)
 member(b,"bastion",root,action,phase,k,.0,q,attack,t)
 stampede(b,p,q,r,t,d)
 for j in count(marks):
  var target:=chest(q,marks,j)
  contact_mark(b,target,d,r*(.67 if j==0 else .39),t,AMBER,1.11)
 var ward:=window(t,1.324,1.579,2.31,3.156)
 portal(b,pos+UP*1.18+dir*1.95,d,r*.634,t,ward*.731,BRASS)
 print_at(b,pos,r*.79,t-1.391,1.813,IVORY,ward)

static func stampede(b,p:Vector3,q:Vector3,r:float,t:float,d:Vector3)->void:
 for i in 7:
  var foot:=-1.069+.157*i
  var mark:=ram_path(p,q,foot)+d.cross(UP)*(.52 if i%2 else -.52)
  ground_dust(b,mark,r*.34,t-foot)
  Edge.scuff(b,mark,d,r*.31,t-foot,.8,BRASS)
 var age:=t+.749
 portal(b,p+d*.86+UP*1.12,d,r*.866,age,window(t,-1.67,-1.29,-.83,-.537)*.84,AMBER)
 if t<0.:return
 Impact.surge(b,q,r,r*.39,t,Impact.SUN,.64,b.salt)
 Impact.scatter(b,q,r,t,Impact.SUN,1.48,b.salt,.726,.841)
 gust(b,q+UP,d+UP*.243,r*.97,t,AMBER)
 ground_dust(b,ram_path(p,q,.223),r,t-.154)

static func flank(p:Vector3,q:Vector3,t:float,side:float)->Vector3:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)*side
 var approach:=smoothstep(-1.329,-.251,t)
 var a:=p+n*.481
 var pin:=q-d*2.737+n*2.619
 var dir:=Motion.direction(pin,q)
 var at:=a.lerp(pin,approach)+n*sin(PI*approach)*.916
 var through:=q-dir*1.213
 var u:=clampf((t+.215)/.215,.0,1.)
 var brake:=1.-pow(1.-clampf((t-.071)/.584,.0,1.),2.16)
 var air:=sin(PI*.578*u+1.326*brake)*.81
 return at.lerp(through,u)+dir*3.847*brake+UP*maxf(.0,air)

static func hunt(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var target:=chest(q,marks)
 var d:=Motion.direction(p,q)
 var signet:=window(t,-1.169,-.761,-.059,.184)
 portal(b,target,d,r*.56,t,signet*.74,PEARL)
 spark(b,target,r*.347,signet*.641,IVORY,.741)
 for i in 2:
  var side:=-1. if i else 1.
  var age:=t-beat(Book.ROWS.hunt,i)
  var at:=flank(p,q,age,side)
  var dir:=Motion.direction(flank(p,q,-.226,side),q)
  var travel:=Motion.direction(p,flank(p,q,-.226,side))
  var axis:=travel.slerp(dir,smoothstep(-.86,-.264,age))
  var pivot:=smoothstep(.551,1.379,age)
  axis=axis.rotated(UP,side*PI*pivot)
  var root:=face(at,axis,1.)
  var lit:=window(age,-.351,-.143,.057,.448)
  var dye:=FROST if i else BLAZE
  var attack:=age>-.315 and age<.439
  var u:=.538*smoothstep(-.317,.0,age)+.462*smoothstep(.078,.439,age)
  if not attack:u=fposmod((age+1.39)*(1.739 if age<.0 else .714),1.)
  member(b,"hunt",root,"Attack" if attack else "Walk",u,life("hunt",t,.48),float(i),target,lit,age)
  var previous:=flank(p,q,age-.127,side)+UP*.73
  jets(b,previous,at+UP*.73,.631,age,1.,dye,lit,3)
  ground_dust(b,flank(p,q,-.242,side),r*.471,age+.233)
  Edge.scuff(b,flank(p,q,.238,side),dir,r*.791,age-.237,.842,dye)
  cut(b,target,dir,age,r*.537,i,dye)
  gust(b,target,dir,r*.713,age,dye)
 if t>.044:Impact.surge(b,q,r,r*.453,t-.044,Impact.ARC,.52,b.salt)

static func fox_root(p:Vector3,q:Vector3,t:float,j:int)->Transform3D:
 var d:=Motion.direction(p,q)
 var n:=d.cross(UP)
 var pivot:=smoothstep(-.931,.061,t)
 var base:=p+d*(2.641+.33*pivot)-n*(.884-.196*pivot)
 if j==0:return face(base,d.rotated(UP,-1.023+.884*pivot),1.)
 var v:=smoothstep(-.658,.171,t)
 var side:=1. if j==1 else -1.
 var at:=base.lerp(q-d*1.347,v)+n*side*(1.92*v+.34*sin(PI*v))
 at+=n*.163*sin(4.3*t+side)*v
 return face(at,d.rotated(UP,side*(v*.741-.296)),.688)

static func kitsune(b,p:Vector3,q:Vector3,r:float,t:float,marks:PackedVector3Array)->void:
 var k:=life("kitsune",t,.621)
 var phase:=smoothstep(-1.292,2.485,t)
 var main:=fox_root(p,q,t,0)
 var at:float=b.forms.time("fox","Attack",phase)
 var guard:=window(t,-.694,-.33,1.327,1.884)
 for i in 3:
  var root:=main if not i else fox_root(p,q,t,i)
  var mode:="Attack" if i==0 else "Walk"
  var u:=phase if i==0 else fposmod((t+.693)*1.49,1.)
  member(b,"kitsune",root,mode,u,k if i==0 else guard,float(i),q,.286*guard,t)
  if i and guard>.0 and not b.distant:
   var ghost:=root.origin
   Glow.fireflies(b,ghost,1.1,1.4,t+.696,2.57,ROSE,2,b.salt+i)
   flash(b,ghost+UP*.616,1.029,ROSE,guard*.623)
 var body:=main.scaled_local(Vector3.ONE*SIZE.kitsune)
 for j in 9:
  var tail:=attach(b,"fox",body,at,"Silk"+str(j))
  var fade:=window(t,-1.023+.042*j,-.487+.042*j,1.614,2.34)
  if not b.distant:Glow.shine(b,tail,.291,fade*.741,ROSE)
  fox_fire(b,tail,chest(q,marks,(j%5)%count(marks)),r,t,j)
 print_at(b,main.origin,r*.681,t+1.183,3.315,ROSE,k*.623)

static func fox_fire(b,tail:Vector3,target:Vector3,r:float,t:float,j:int)->void:
 var wave:=j%5
 var age:=t-beat(Book.ROWS.kitsune,wave)
 if age<-.427 or age>.742:return
 var up:=1.15+.081*j
 var u:=clampf(1.+age/.427,.0,1.)
 var d:=Motion.direction(tail,target)
 var hue:=ROSE if j%2 else IVORY
 if age<.201:Glow.line(b,tail,target,.647,t,1.+age/.427,hue,up,.47)
 if age<.14:
  var n:=d.cross(UP)*sin(2.399*j)*sin(PI*u)*.121
  var head:=arch(tail,target,up,u)+n
  var live:=window(age,-.427,-.326,.0,.14)
  flash(b,head,.826,hue,live)
  if not b.distant:spark(b,head,.456,live,hue,t*4.39)
 if j<5:contact_mark(b,target,d,r*.381,age,hue)
