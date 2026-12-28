# One effect at chosen seconds on open ground. The release of its cast is second 0, so the charge before it can be seen too.
#   look only=strip key=flare r=4 life=5 at=-0.1,0.1,0.3 zoom=24 gap=8 slot=1
extends RefCounted
# The charge that goes before a cast: which slot of the hero it is and how long it lasts.
const CHARGE={"pierce":[0,.22],"flare":[1,.2],"dawn":[4,.32]}

## Open ground beside the fortress, half road and half grass.
const SPOT=Vector2(0.,13.)

static func value(key:String,other:String)->String:
 for a in OS.get_cmdline_user_args():
  if a.begins_with(key+"="):return a.trim_prefix(key+"=")
 return other

# The watcher on trial against a real crowd: a photo of each of the first shots that is in the air.
static func shots(tour)->void:
 tour.action("choose")
 await tour.frames()
 tour.action("drill"+str(tour.Ids.heroes[0]))
 if not await tour.enter("shots"):return
 var n:=0
 for i in 160:
  await tour.step(1)
  if not tour.w.visual.quiver.shots.any(func(s):return s[1].length()>.5):continue
  await tour.view("shot-z9-%04d"%n,Vector2(tour.game.s.leader.x,tour.game.s.leader.z),9. if n<2 else 17.)
  n+=1
  await tour.step(5)
  if n>3:break
 tour.check(n>0,"her arrows are lit")
 await tour.leave()

static func run(tour)->void:
 if value("key","")=="shot":
  await shots(tour)
  return
 tour.action("siege")
 await tour.frames()
 tour.action("mass")
 if not await tour.enter("strip"):return
 await tour.step(2)
 var game=tour.game
 var world=tour.w
 var keys:=value("key","flare").split(",")
 var radii:=value("r","4").split(",")
 var lives:=value("life","5").split(",")
 var gap:=float(value("gap","0"))
 for z in value("zoom","24").split(","):
  for n in keys.size():
   for s in value("at","0.5").split(","):
    var t:=float(s)
    var rows:=[]
    var from:=[SPOT.x-gap*.5,SPOT.y]
    var to:=[SPOT.x+gap*.5,SPOT.y]
    var now:float=game.s.step
    if CHARGE.has(keys[n]) and t<0.:
     var c:Array=CHARGE[keys[n]]
     rows.append({"id":2,"key":"focus","p":from,"q":to,"radius":c[0],"start":now-(t+c[1])*20.,"life":c[1]*20.,"seat":0})
    if t>=0.:
     for k in keys[n].split("+"):
      rows.append({"id":2+rows.size(),"key":k,"p":from,"q":to,"radius":float(radii[mini(n,radii.size()-1)]),"start":now-t*20.,
       "life":float(lives[mini(n,lives.size()-1)])*20.,"seat":0})
    game.s.effects=rows
    world.current.effects=rows
    await tour.view("%s-z%s-%04d"%[keys[n],z,roundi(t*100.)+100],SPOT,float(z))
 if value("cost","")!="":
  await tour.clocked("with",SPOT,24.)
  game.s.effects=[]
  world.current.effects=[]
  await tour.clocked("without",SPOT,24.)
 await tour.leave()
