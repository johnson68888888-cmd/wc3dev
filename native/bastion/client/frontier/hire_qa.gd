# Start from a cleared copy of the largest realm. Use normal buttons, input and the save codec thereafter.
extends "res://frontier/qa.gd"

func write_fixture(data:Dictionary)->bool:
 var exp:=RegEx.new()
 exp.compile("\\.0(?=[,}\\]])")
 var raw:=exp.sub(JSON.stringify(data,"",false,true),"",true)
 if not game.sim.restore(raw):return false
 game.enter()
 return true

func held()->bool:
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var s:Dictionary=data.state
 s.wilderness=[]
 var owner:Dictionary=s.seats[int(game.s.seat)]
 owner.gold=8000
 owner.wood=5000
 s.units=s.units.filter(func(u):return u.seat==game.s.seat)
 s.waves[0].next=80000
 for c in s.camps:c.left=0
 var layer:Dictionary=game.world.rules.maps[5].layer
 owner.frontier.lodge=true
 for i in layer.sites.size():
  if layer.sites[i].skin in game.hud.HIRE_ORIGINS:
   owner.frontier.claims[i].own=true
   owner.frontier.claims[i].progress=1.
 return write_fixture(data)

func spot(k:int)->Vector2:
 var d:Dictionary=game.world.rules.buildings[k]
 var home:Array=game.s.home
 var c:=Vector2(floorf(home[0]),floorf(home[1]))+Vector2(fmod(d.width,2.),fmod(d.depth,2.))*.5
 for dist in range(5,18):
  for z in range(-dist,dist+1):
   for x in range(-dist,dist+1):
    if maxi(absi(x),absi(z))!=dist:continue
    var p:=c+Vector2(x,z)
    if game.sim.check_site(k,p.x,p.y,false).is_empty():return p
 return Vector2.INF

func place(k:int)->bool:
 var p:=spot(k)
 if p==Vector2.INF:
  check(false,"no space "+str(k))
  return false
 var w=game.world
 await centre(p-Vector2(0,1.45),17.)
 action("build"+str(k))
 await frames()
 var n:int=game.s.sites.size()
 click(w.pixel(p))
 await play(int(w.rules.buildings[k].seconds*20)+2)
 var valid:bool=game.s.sites.size()>n and game.selected().get("k",-1)==k
 # Without the worker the fixture selects what it laid out; the page follows a real selection only.
 game.selection_tab()
 await frames()
 check(valid,"place %d at %s"%[k,p])
 if not valid:print("site reason ",game.hud.toast," sites ",n," → ",game.s.sites.size()," picked ",
  game.selected().get("k",-1)," gold ",game.s.gold," snap=",game.hud.snap)
 return valid

func parade()->void:
 game.sim.begin(5,1.,false)
 var data:Dictionary=JSON.parse_string(game.sim.snapshot())
 var w=game.world
 var s:Dictionary=data.state
 var base:Dictionary=s.units[0]
 var center:=Vector2(0.,-16.)
 s.heavy=true
 for tree in s.trees:
  if absf(tree.p[0])<28 and tree.p[1]>-36 and tree.p[1]<4:tree.stock=0
 s.units=[]
 data.local.site=0
 data.local.picked=[]
 var lineup:Array=w.rules.buildings[Ids.site("lordAltar")].train+w.rules.buildings[Ids.site("mercenaryCamp")].train
 assemble_contracts(lineup,w,base,s,data,center)
 if not write_fixture(data):
  check(false,"deploy roster")
  return
 check(game.s.count==37,"all contracts")
 await centre(center+Vector2(0,2.3),53.)
 for k in lineup:
  for part in w.roster[k][w.detail()]:
   check(w.squads.has(part) and w.squads[part].visible,"deployed "+part)
 await shot("hire-roster")
 check(game.hud.scroll(Vector2(600,game.hud.tall-100.),9) and game.hud.roll_row>0,"the wheel turns the group's rows")
 await frames()
 await shot("hire-roster-last")
 game.controls.action("roster"+str(Ids.unit("hire-arcane-lord")))
 await frames()
 check(game.s.count==1 and game.s.unit.k==Ids.unit("hire-arcane-lord"),"filter by contract")
 for z in [62.,118.]:await centre(center,z)
 await centre(center-Vector2(0,10.4),30.)
 await shot("hire-lords")
 # The two who change once they are struck down.
 for u in s.units:
  if u.k=="core:hire-sky-emperor":u.k="core:hire-sky-ascended"
  elif u.k=="core:hire-arcane-lord":u.k="core:hire-arcane-empress"
 if not write_fixture(data):check(false,"deploy the later forms")
 await centre(center-Vector2(0,10.4),30.)
 for key in ["hire-sky-ascended","hire-arcane-empress"]:
  for part in w.roster[Ids.unit(key)][w.detail()]:
   check(w.squads.has(part) and w.squads[part].visible,"deployed "+part)
 await shot("hire-later-forms")

func assemble_contracts(lineup:Array,w,base:Dictionary,s:Dictionary,data:Dictionary,center:Vector2)->void:
 for i in lineup.size():
  var k:int=lineup[i]
  var d:Dictionary=w.rules.units[k]
  var u:=base.duplicate(true)
  s.next_id+=1
  u.id=s.next_id
  u.k=d.uid
  u.max=d.hp
  u.hp=d.hp
  data.local.picked.append(u.id)
  u.hold=true
  u.goal=null
  u.yaw=0.
  u.scale=d.scale[0]
  var row:=floori(i/6.)
  var gap:=5.8 if row<2 else 3.8
  if i==36:row=5
  var col:=6 if i==36 else i%6
  u.pos=[center.x+(col-2.5)*gap,center.y+[-12.,-5.2,.5,5.,8.8,12.][row]]
  u.prev=u.pos
  s.units.append(u)

func exercise()->void:
 if not await enter(5,false):return
 check(not game.s.contracts.camp and not game.s.contracts.altar,"initial locks")
 if not held():
  check(false,"restore cleared realm")
  return
 await frames()
 if not await place(Ids.site("lordAltar")):return
 var w=game.world
 var b:Dictionary=game.selected()
 check(game.s.contracts.list.size()==16,"pact titles")
 var beam=w.halls.alive[w.works.sites[b.id].node].beam
 var y:float=beam.position.y
 await play(38)
 check(beam.visible and absf(beam.position.y-y)>.02,"rising temple")
 action("pactarcane-lord")
 await frames()
 await shot("hire-temple")
 action("pactcaldera")
 await frames()
 action("train"+str(Ids.unit("hire-colossus")))
 await frames()
 check(float(Ids.unit("hire-colossus")) in game.s.contracts.capped,"unique queue")
 check(game.save_game(),"save pact")
 await shot("hire-thread")
 action("recede0")
 await frames()
 check(not float(Ids.unit("hire-colossus")) in game.s.contracts.capped,"released contract")
 hotkey(KEY_L)
 await frames()
 await play(20*int(w.rules.units[Ids.unit("hire-colossus")].seconds)+5)
 check(not game.sim.batch(Ids.unit("hire-colossus")).is_empty()
  and float(Ids.unit("hire-colossus")) in game.s.contracts.capped,"summon after load")
 if not await place(Ids.site("mercenaryCamp")):return
 check(game.s.contracts.list.size()==21,"outpost titles")
 for tag in ["warden-lodge","sky-hive","court-temple","arcane-college","mercenary-hall"]:
  action("pact"+tag)
  await frames()
  check(game.hud.allegiance==tag,tag)
 action("train"+str(Ids.unit("hire-hammer-guard")))
 await frames()
 await shot("hire-lodge")
 await play(204)
 check(not game.sim.batch(Ids.unit("hire-hammer-guard")).is_empty(),"hammer contract")
 await shot("hire-soldier")
 await parade()

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(4)
 await exercise()
 print("HIRE QA failures=",failed)
 game.shutdown(0 if not failed else 1)
