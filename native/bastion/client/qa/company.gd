# Real menu and input handlers drive the packaged client. Replay and save paths never use the personal slot.
extends "res://thread_qa.gd"
var coop:=false
var observe:=false
var recorded:=false
var save_step:=0
var last_report:=0
var last_wave:=-1
var saved_stats:=[]
var started:=0
var seen_spectator:=false
var saw_battle:=false
var scan_due:=0

func run(host,path:String)->void:
 game=host
 out=path+"/"
 var args:=OS.get_cmdline_user_args()
 observe=args.has("observe")
 coop=observe or args.has("coop")
 await frames()
 action("new")
 await frames()
 action("format1" if coop else "format2")
 await frames()
 await shot("deployment")
 action("found")
 if await wait_for(arrived,"enter multiplayer battle"):
  await frames()
  await orders()
  if not failed:
   await play()
 print("COMPANY failures=",failed)
 game.shutdown(0 if not failed else 1)

func orders()->void:
 var team:Dictionary=game.s.company
 check(game.paused and game.s.step==0 and game.s.trip.fog and game.s.difficulty==1,"normal with fog")
 check(team.multiple and team.cities==3 and team.wave==coop and team.war!=coop,"mode and teams")
 check(team.allies.size()==(3 if coop else 1),"known allies")
 check(game.s.deputy.count(true)==0,"manual control by default")
 check(get_viewport().get_texture().get_image().get_size()==Vector2i(3840,2160),"drawn at 4K")
 await shot("opening")
 game.controls.action("all")
 await wait_for(settled,"select starting defenders")
 game.controls.action("hold")
 await wait_for(settled,"hold first line")
 action("deputy")
 await frames()
 for j in (0 if observe else 5):
  action("duty"+str(j))
  await wait_for(settled,"delegate "+str(j))
  await frames()
 check(game.s.deputy.count(true)==(0 if observe else 5),"agreed duties")
 await shot("delegation")
 action("deputy")
 await frames()
 if coop:
  action("point_call")
  click(game.hud.MAP.get_center())
  await wait_for(settled,"ally signal")
  check(game.s.company.allies[0].ping!=null,"visible signal")
  action("give_g1")
  await wait_for(settled,"token of support")
  check(game.s.gold==250,"paid 50 gold")
 action("speed4")
 action("pause")
 await wait_for(func():return arrived() and game.s.step>=80,"begin simulation")
 check(game.speed==4,"5x engaged")
 started=Time.get_ticks_msec()

func mid_save()->void:
 action("pause")
 await wait_for(settled,"freeze for checkpoint")
 save_step=int(game.s.step)
 saved_stats=[game.s.gold,game.s.wood,game.s.allies,game.s.kills,game.s.wave]
 check(game.paused and game.save_game(),"request save")
 await wait_for(settled,"save complete")
 check(FileAccess.file_exists(game.slot) and game.saved,"durable slot")
 await shot("checkpoint")
 action("pause")
 await wait_for(func():return game.s.step>save_step,"unpause")
 print("CHECKPOINT step=",save_step," values=",saved_stats)

# Use the player's visible radar contacts for lethal volleys that leave no wounded survivors.
func city_fight(s:Dictionary)->Variant:
 var marks:PackedFloat32Array=game.sim.batch(-3)
 var ours:Array[Vector2]=[]
 var rivals:Array[Vector2]=[]
 for i in range(0,marks.size(),3):
  var flag:Dictionary=s.company.flags[int(marks[i+2])]
  if not flag.city:continue
  var point=Vector2(marks[i],marks[i+1])
  if flag.ally:ours.append(point)
  else:rivals.append(point)
 if ours.size()<4 or rivals.size()<5:return null
 for q in rivals:
  var contacts:=0
  var cluster:=0
  var sum:=Vector2.ZERO
  for p in ours:
   if p.distance_squared_to(q)<529.:
    contacts+=1
    sum+=p
  if contacts<4:continue
  for p in rivals:
   if p.distance_squared_to(q)<225.:
    cluster+=1
    sum+=p
  if cluster>=5:return sum/(contacts+cluster)
 return null

# Frame the action using only visible health bars and radar.
func skirmish(s:Dictionary)->bool:
 if (s.wave<3 if coop else s.kills<8) or s.status or s.step<scan_due:return false
 scan_due=int(s.step)+6
 var markers:PackedFloat32Array=game.sim.batch(-2)
 var positions:Array[Vector2]=[]
 for i in range(0,markers.size(),16):
  if markers[i+14]<0. and markers[i+12]<1.:
   positions.append(Vector2(markers[i+3],markers[i+11]))
 var group:=0
 var center:=Vector2.ZERO
 for q in positions:
  var n:=0
  var total:=Vector2.ZERO
  for p in positions:
   if q.distance_squared_to(p)<180.:
    total+=p
    n+=1
  if n>group:
   group=n
   center=total/n
 if group<4:
  if coop:return false
  var contact=city_fight(s)
  if contact==null:return false
  center=contact
 game.world.zoom=36.
 game.world.focus=center
 game.controls.aim()
 print("CONTACT step=",s.step," wounded=",group," point=",center)
 return true

func progress()->void:
 var s:Dictionary=game.s
 if int(s.step)-last_report>=1200 or int(s.wave)!=last_wave or s.status!=0:
  last_report=int(s.step)
  last_wave=int(s.wave)
  print("MATCH step=",s.step," wave=",s.wave," cities=",s.company.cities," troops=",s.allies," kills=",s.kills,
   " spectator=",s.company.watch," speed=",game.speed," ms=",Time.get_ticks_msec()-started)
 if not saw_battle and skirmish(s):
  saw_battle=true
  await shot("fighting")
 if s.company.watch and not seen_spectator:
  seen_spectator=true
  for c in game.s.company.allies:
   if not c.dead:
    action("jump"+str(int(c.id)))
    break
  await shot("observing")

func exported()->void:
 recorded=true

func play()->void:
 while arrived() and not failed and not game.s.status and game.s.step<108000:
  await frames(1)
  if not arrived() or Time.get_ticks_msec()-started>2100000:break
  if not save_step and game.s.step>=3200 and not game.s.status:await mid_save()
  await progress()
 check(arrived() and game.s.status!=0 and game.s.step<=108000,"settled within 90 game minutes")
 if failed:return
 var rows:Array=game.s.company.scores
 check(rows.size()==(5 if coop else 4) and rows.filter(func(c):return c.won).size()>=1,"all participants scored")
 check(save_step>0 and save_step<game.s.step,"mid-match save")
 if observe:
  check(seen_spectator and rows[game.s.seat].dead,"own base fell")
  check(game.s.status==1 and rows[game.s.seat].won,"ally victory counted for observer")
 print("SCORES ",JSON.stringify(rows))
 await shot("settlement")
 var ticket:int=game.sim.write_replay(out+"record.json")
 game.pending_orders[ticket]={"op":"record","success":exported}
 await wait_for(func():return recorded,"export player commands")
 if failed:return
 var tail=JSON.parse_string(FileAccess.get_file_as_string(out+"record.json")).tail
 print("FINISH step=",game.s.step," status=",game.s.status," hash=",tail.hash)
 game.controls.action("load")
 if await wait_for(arrived,"load live slot"):
  await frames()
  var s:Dictionary=game.s
  check(s.step==save_step and [s.gold,s.wood,s.allies,s.kills,s.wave]==saved_stats,"restore saved economy and forces")
  check(game.paused and s.deputy.count(true)==(0 if observe else 5),"restore paused deputy")
  await shot("restored")
