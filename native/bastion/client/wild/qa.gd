# Exercise the normal drill menu then isolate every authored mask with the same simulation and renderer.
extends "res://frontier/hire_qa.gd"

func duel(index:int)->bool:
 action("choose")
 await frames()
 action("matchup"+str(index))
 await frames()
 if index==1:await shot("wild-choose")
 action("drill"+str(Ids.unit("iron-guard")))
 for i in 100:
  await frames(1)
  if game.mode=="battle":break
 if game.mode!="battle" or game.s.matchup!=index:
  check(false,"boot encounter "+str(index))
  return false
 check(game.paused,"start paused")
 check(game.s.ancients.size()==1 and game.s.allies==13,"hero and survivors")
 await play(7)
 check(game.s.ancients[0].slot>=0,"automatic encounter cast")
 await shot("wild-duel"+str(index))
 check(game.save_game(),"save live encounter")
 await play(28)
 check(game.restore_game(),"read live encounter")
 game.enter()
 check(game.s.step==7 and game.s.matchup==index,"encounter restored")
 return true

func spell(index:int,slot:int,ally:bool)->void:
 var w=game.world
 var key:String=w.visual.NAMES[slot+(index-1)*3]
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var s:Dictionary=data.state
 var boss:Dictionary=s.units.back()
 var unit:Dictionary=s.units[1]
 var spec:Dictionary=w.rules.wild.fire[slot] if index==1 else w.rules.wild.stag[slot]
 s.units=[boss]
 var viewer:=int(game.s.seat)
 s.seats[viewer].hero=null
 s.seats[viewer].leader=JSON.parse_string(clean).state.seats[viewer].leader
 s.matchup="core:none"
 s.step=0
 data.local.site=0
 data.local.picked=[]
 s.waves[0].next=120 if ally else 80000
 s.tactics=JSON.parse_string(clean).state.tactics
 var k:int=([Ids.unit("hire-caldera"),Ids.unit("hire-crown-stag")] if ally else [Ids.unit("visitor-caldera"),Ids.unit("visitor-crown-stag")])[index-1]
 boss.k=w.rules.units[k].uid
 boss.seat=viewer if ally else s.mode.guards
 boss.yaw=0.
 boss.swing=0
 boss.pos=[0.,10.]
 boss.prev=boss.pos
 boss.condition.casting=0
 boss.hold=true
 boss.hit=0
 boss.cool=400
 var other:Dictionary=w.rules.units[Ids.unit("walker-a") if ally else Ids.unit("ranger-unit")]
 unit.k=other.uid
 unit.scale=other.scale[0]
 unit.condition.drain=0.
 unit.seat=s.mode.waves[0].seat if ally else viewer
 unit.stun=800
 unit.hold=true
 unit.hp=1250.
 unit.max=1250.
 unit.hit=0
 unit.swing=0
 unit.yaw=PI
 for i in 39:
  var u:=unit.duplicate(true)
  s.next_id+=1
  u.id=s.next_id
  var x:float=(i%7-3)*1.67
  var z:float=floori(i/7.)*1.67+4.95
  if i==0:
   x=0.
   z=4.35
  if index==2 and slot==2:
   if i>14:continue
   x=(i%3-1)*.83
   z=7.+floorf(i/3.)*.93
  u.pos=[x,z+10.]
  u.prev=u.pos
  s.units.append(u)
 var options:=[500,500,500]
 options[slot]=0
 s.wilderness=[{"id":boss.id,"kind":w.rules.units[k].wild,"round":slot,"ready":options}]
 if not write_fixture(data):
  check(false,"fixture "+key)
  return
 await frames()
 action("speed0" if ally else "speed1")
 await frames()
 check(game.speed==(0 if ally else 1),"speed "+key)
 w.bearing=.99 if ally else .52
 await centre(Vector2(0.,14.2),23. if ally else 30.)
 var count:int=ceili(spec.contact*20.)+(5 if index==2 else 1)
 await play(count-7)
 check(game.s.ancients[0].slot==slot,"start "+key)
 if not ally:await shot("wild-"+key+"-warn")
 var clip:String=spec.sound[0][1]
 check(w.voices.clip(clip,0).get_length()>.02,"audio "+clip)
 game.hud.clear_view=true
 for j in 23:
  game.tick(.05 if not ally else .1)
  await frames(1)
  if j==5 and not ally and key=="bolides":await shot("wild-fall")
  if j==9:
   var tips:PackedVector3Array=w.visual.body_points(game.s.ancients[0],0.)
   check(tips.size()==5,"pose sockets "+key)
   if not ally:print("anchors ",key," ",tips)
  if j==10 and not ally:await shot("wild-"+key+"-contact")
  if j==14 and not ally:await shot("wild-"+key+"-after")
  if j==18:
   check(w.visual.pool.live.rent+w.visual.pool.live.seam>0,"ground warning "+key)
   await shot("wild-"+key+("-night" if ally else ""))
 game.hud.clear_view=false
 check(game.s.night==ally,"sky "+key)
 check(JSON.parse_string(game.sim.snapshot()).state.units.slice(1).any(func(u):return u.hit>0),"hit "+key)

var clean:String
func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(4)
 for index in [1,2]:
  if not await duel(index):break
  var src:String=game.sim.snapshot()
  game.sim.begin(5,1.,false)
  clean=game.sim.snapshot()
  for j in 3:
   for ally in [false,true]:
    check(game.sim.restore(src),"reset encounter")
    await spell(index,j,ally)
  game.menu()
  await frames()
 print("WILD QA failures=",failed)
 game.shutdown(0 if not failed else 1)
