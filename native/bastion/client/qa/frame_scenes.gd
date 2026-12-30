# Build the seven starts synchronously, before the live worker takes ownership of the simulation.
extends "res://qa/look.gd"

const WARM=6
const LENGTH=44
const REPEATS=3
var scenes:=[]

func stage()->bool:
 w=preload("res://qa/frame_world.gd").new()
 game.world=w
 game.add_child(w)
 await w.prepare(game.folder,game.sim,game.catalog)
 w.calm=true
 if not await ninth_start():return false
 remember("ninth-wide",thickest(),40.,1400)
 await step(WARM+LENGTH)
 remember("ninth-close",thickest(),24.,1600)
 await leave()
 if not await review_map("machines"):return false
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 var home:=Vector2(game.s.home[0],game.s.home[1])
 machine_line(doc.state,home,false)
 if not write_fixture(doc):return false
 await step(12)
 remember("machines",home+Vector2(0.,13.),26.,20)
 if not four_heroes():return false
 remember("awakened",home+Vector2(0.,9.),19.,4)
 game.sim.begin(3,1.,true)
 await game.enter()
 await step(2)
 remember("twelve",Vector2(0.,1.),33.,12000)
 var formation:=FileAccess.get_file_as_bytes(game.folder+"formation.bin").to_float32_array()
 if not game.sim.five(formation,1,game.level):
  check(false,"load five calamities formation")
  return false
 await game.enter()
 await step(18)
 remember("five",Vector2(0.,8.),149.,13000)
 game.menu()
 await frames()
 return await camp() and scenes.size()==7 and failed==0

func remember(id:String,focus:Vector2,zoom:float,minimum:int)->void:
 w.stand(focus,zoom,0.)
 var file:=out+id+".v9"
 var snapshot:String=game.sim.snapshot()
 if not save_fixture(file,snapshot):return
 print("STAGED ",id," tick=",game.s.step," camera=",focus," zoom=",zoom," allies=",game.s.allies,
  " foes=",game.s.foes," night=",game.s.night," risen=",game.s.risen.size())
 scenes.append({"id":id,"path":file,"rules":game.adopted,"from":int(game.s.step),"min":minimum,
  "focus":focus,"zoom":zoom,"snapshot":snapshot.sha256_text()})

func camp()->bool:
 game.hud.choose_format(0)
 game.Prefs.rules={"preset":"core:standard","options":{"horde":"full"}}
 if not await review_map("camp"):return false
 game.hud.set_deputy(4)
 game.sim.advance(2400)
 game.refresh(true)
 for site in game.s.sites:
  if site.k==Ids.site("hive"):
   remember("camp",Vector2(site.x,site.z+7.),34.,10)
   return true
 check(false,"visible hive at night")
 return false

func four_heroes()->bool:
 var team:=[]
 for k in Ids.heroes:
  game.sim.trial(k)
  if k==Ids.heroes[0]:
   var problem:String=game.sim.command(JSON.stringify({"op":"gear","cmd":{"act":"practice"}}))
   if problem!="":
    check(false,"practice weapon: "+problem)
    return false
  team.append(JSON.parse_string(game.sim.snapshot()).state)
 var weapon:=practice_weapon(team[0])
 if weapon.is_empty():return false
 game.hud.choose_format(1)
 game.hud.towns[3].kind=2
 var setup:Dictionary=game.hud.founding(game.levels[game.level].v)
 var error:String=game.sim.council(JSON.stringify(setup))
 if error!="":
  check(false,"four allied cities: "+error)
  return false
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 var s:Dictionary=doc.state
 for i in team.size():
  var seat:Dictionary=s.seats[i]
  var trial:Dictionary=team[i]
  var unit:Dictionary=trial.units[0]
  s.next_id+=1
  unit.id=s.next_id
  unit.seat=i
  unit.pos=[setup.p[0]-6.+4.*i,setup.p[1]+9.]
  unit.prev=unit.pos
  unit.hold=true
  s.units.append(unit)
  seat.hero=unit.k
  seat.leader=trial.seats[0].leader
  seat.leader.id=unit.id
  seat.leader.p=unit.pos
  var gear:=weapon.duplicate(true)
  if i>0:gear.base=game.catalog.stores.kinds[i].weapon
  seat.kit.slots[0]=gear
  seat.kit.level[0]=game.catalog.stores.upgrade.max
 if not write_fixture(doc):
  check(false,"four hero snapshot accepted")
  return false
 check(game.s.risen.size()==4,"four awakened weapons, found "+str(game.s.risen))
 return game.s.risen.size()==4

# Only the watcher's practice set contains a weapon. Use its purple roll on each hero's own weapon base.
func practice_weapon(trial:Dictionary)->Dictionary:
 for drop in trial.seats[0].kit.drops:
  if game.catalog.stores.bases[drop.gear.base].slot!=0:continue
  var gear:Dictionary=drop.gear
  gear.erase("set")
  return gear
 check(false,"weapon in the watcher's practice kit")
 return {}

# In the menu all wearers are hidden. Restore the preview without replacing the material's sampler.
func retire_skin(view):
 if headless():return null
 var assets=view.assets
 var i:int=assets.victim(assets.wardrobe)
 if i<0:
  check(false,"inactive skin to evict")
  return null
 var coat=assets.wardrobe[i]
 var sampler:RID=coat.sheet.sampler.get_rid()
 if not await wait_for(func():
  assets.begin_frame()
  return assets.frame>=assets.cooldown and assets.trim(view),"evict inactive skin"):return null
 await frames(2)
 check(not coat.done and not coat.sheet.bound and not coat.sheet.target.is_valid(),"released skin "+coat.key)
 check(coat.sheet.preview and sampler==view.surfaces[coat.key].get_rid(),"same sampler for "+coat.key)
 return coat
