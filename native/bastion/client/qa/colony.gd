# Use a normal launch with fog disabled. No special rules or grants for the colony.
extends "res://frontier/qa.gd"

func picture(key:String)->void:
 game.hud.pointer=Vector2(-100,-100)
 game.hud.expire=0
 game.hud.queue_redraw()
 await frames(6)
 var image:=get_viewport().get_texture().get_image()
 check(image.save_jpg(out+key+".jpg",.97)==OK,key+" "+str(image.get_size()))

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames()
 action("page_rules")
 await frames()
 action("rule:horde:3")
 await frames()
 check(game.Prefs.rules.options.get("horde")=="full","full faction selectable")
 await shot("colony-rules")
 if not await enter(0,false):
  game.shutdown(1)
  return
 game.paused=true
 await frames()
 check(get_viewport().size==Vector2i(3840,2160) and game.Prefs.now.gfx=="ultra","4K ultra")
 var w=game.world
 var pack:Dictionary=w.read_json("director")
 check(not pack.works.is_empty() and not pack.troops.is_empty(),"director sites and troops")
 check(pack.works.R01[0].mesh=="director-R01","independent mesh for the raid pit")
 var buildings:Dictionary=w.read_json("colony")
 check(buildings.has("B01") and buildings.has("R01") and not buildings.has("troops"),"separate camp models")
 var dens:Array=game.s.sites.filter(func(b):return b.k==Ids.site("hive"))
 check(dens.size()==1,"one visible hive")
 check(game.s.sites.filter(func(b):return b.k==Ids.site("nest")).size()==2,"two nests")
 check(not Ids.plans.has(Ids.site("nest")),"no horde in human palette")
 if not dens.is_empty():
  await hive_growth(dens,w)
 print("COLONY failures=",failed)
 game.shutdown(0 if not failed else 1)

func hive_growth(dens:Array,w)->void:
 var hive:Dictionary=dens[0]
 var p:=Vector2(hive.x,hive.z)
 game.hud.set_deputy(4)
 await frames()
 check(game.s.deputy.count(true)==5,"automated human city")
 await centre(p+Vector2(0.,5.),38.)
 await picture("colony-opening")
 await centre(p+Vector2(0.,2.3),23.)
 await picture("colony-hive")
 await play(2300)
 check(game.s.sites.any(func(b):return b.k==Ids.site("R01") and b.progress>=1.),"functioning flesh works")
 check(game.s.wave==0 and game.s.step==2300,"before first scheduled wave")
 await centre(p+Vector2(0.,6.5),45.)
 await picture("colony-first-raid")
 for rec in w.works.sites.values():
  if rec.b.seat!=game.s.seat:
   check(rec.key!="house" and not Ids.plans.has(rec.b.k),"own mesh "+rec.key)
 for k in ["S02","S04"]:
  check(w.meshes.has(k) and w.meshes[k].has("skin") and w.meshes.has(k+"-mass") and w.meshes.has(k+"-horizon"),
   "motion and paint "+k)
 await play(3300)
 check(game.s.wave>=1 and game.s.status==0 and game.s.step==5600,"fighting after first two waves")
 await centre(p+Vector2(0.,7.),52.)
 await picture("colony-expansion")
 for building in game.s.sites:
  if building.k==Ids.site("S01"):
   await centre(Vector2(building.x,building.z+3.),23.)
   await picture("colony-factory")
   break
 await ruin(p)

# The same camp by night, close to ruin, and coming down. Only the view is told so. The match itself stands still.
func ruin(p:Vector2)->void:
 var w=game.world
 game.hud.herald.clear()
 await centre(p+Vector2(0.,7.),34.)
 await picture("colony-night")
 var t:=Time.get_ticks_usec()
 await frames(200)
 print("MEASURE colony fps=",roundi(200e6/(Time.get_ticks_usec()-t)))
 var near:Array=w.works.sites.values().filter(func(r):return r.has("den") and Vector2(r.b.x,r.b.z).distance_to(p)<16.)
 check(near.size()>=3,"living works "+str(near.size()))
 for rec in near:
  rec.b.hp=rec.b.max*.2
  rec.b.fresh=true
 await frames(10)
 await picture("colony-worn")
 for rec in near:w.works.fall(rec.b.id)
 for i in 3:
  for j in 9:w.works.crumble(.05)
  for rec in near:w.works.spirit.gone(rec)
  await frames(6)
  await picture("colony-fall%d"%i)
