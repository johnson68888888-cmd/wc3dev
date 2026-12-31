# A real map for the Tripo props. Freeze it before driving a collapse and a replacement through the town renderer.
extends RefCounted

func tour(qa)->void:
 if not await qa.review_map("salvage"):return
 var w=qa.w
 var field=w.field
 var goods=field.salvage
 var home:=Vector2(qa.game.s.home[0],qa.game.s.home[1])
 qa.check(field.woods.size()==3,"fir, oak and birch share the felling index")
 qa.check(not goods.positions.is_empty(),"old battery on existing solid ground")
 for p:Vector2 in goods.positions:
  await qa.view("battery",p,8.)
  await qa.view("battery-field",p,30.)
  break
 await woodland(qa,home)
 await portraits(qa)
 await ruins(qa,home)
 await qa.leave()

func woodland(qa,home:Vector2)->void:
 var field=qa.w.field
 var extras=field.extras
 var done:={}
 var cover:={}
 for corner in [home,home+Vector2(50.,-35.),home+Vector2(-65.,-62.),home+Vector2(6.,88.)]:
  qa.w.focus=corner
  qa.w.zoom=25.
  extras.update(qa.w,2.)
  for k in range(6,9):
   var batch:MultiMesh=extras.far_plants.crops[k]
   var key:String=extras.KINDS[k]
   if cover.get(key)==0:continue
   for j in batch.instance_count:
    var point:=batch.get_instance_transform(j).origin
    var p:=Vector2(point.x,point.z)
    var n:=obstacles(extras,p,qa.w.span/2)
    if n>=cover.get(key,100):continue
    cover[key]=n
    done[key]=p
    if n==0:break
 for key in ["shrub","reeds","log"]:
  qa.check(done.has(key),"field has "+key)
  if done.has(key):
   print("MEASURE ",key," foreground=",cover[key]," at ",done[key])
   await qa.view("verge-"+key,done[key],8.)
   var k:int=extras.KINDS.find(key)
   qa.check(in_batch(extras.local_plants.crops[k],done[key]),key+" has a foreground mesh")
   qa.check(not in_batch(extras.far_plants.crops[k],done[key]),key+" is drawn only once")
   qa.w.zoom=42.
   extras.update(qa.w,2.)
   qa.check(extras.local_plants.crops[k].instance_count==0,key+" releases close batch at battle zoom")
   qa.check(in_batch(extras.far_plants.crops[k],done[key]),key+" remains on the same plot")
 for group in field.patches:
  if group[3]!=field.woods[2][0]:continue
  var m:MultiMesh=group[1].multimesh
  var p:=m.get_instance_transform(0).origin
  await qa.view("birch-wood",Vector2(p.x,p.z),17.)
  return
 qa.check(false,"a birch grove was planted")

func in_batch(m:MultiMesh,p:Vector2)->bool:
 for j in m.instance_count:
  var at:=m.get_instance_transform(j).origin
  if p.distance_squared_to(Vector2(at.x,at.z))<.0001:return true
 return false

# Find a real edge that is visible from the south. A tree in the foreground can hide the entire clearing.
func obstacles(extras,p:Vector2,half:int)->int:
 if maxf(absf(p.x),absf(p.y))>=half-8.:return 99
 var n:=0
 for z in range(7):
  for x in range(-2,3):
   if extras.shapes[extras.cell(p+Vector2(x,z),half)] in [1,4,5]:n+=1
 return n

func portraits(qa)->void:
 var hud=qa.game.hud
 var keys:=["status-art","retinue","horde","mages","machines"]
 for key in keys:hud.photo(key)
 if not await qa.wait_for(func():return keys.all(func(k):return hud.photos.has(k)),"painted atlases"):return
 var atlas:Texture2D=hud.photo("status-art")
 qa.check(atlas!=null and atlas.get_width()==1440 and atlas.get_height()==288,"five painted states")
 var states:=["unpowered","switchedOff","overdrive","furnace","scorched"]
 for i in states.size():
  qa.check(hud.ART["status:"+states[i]]==["status-art",5,1,i],"status "+states[i])
 var ids:=["horde-S02","horde-S04","horde-H01","horde-H02","horde-H03","horde-H04","visitor-J3","visitor-arc-S03A",
  "visitor-arc-S07","hire-sky-ascended","hire-arcane-goddess","hire-arcane-empress"]
 var cells:=[6,7,4,5,6,7,9,12,13,9,12,13]
 var sheets:=["horde","horde","retinue","retinue","retinue","retinue","machines","mages","mages",
  "machines","mages","mages"]
 var kinds:=[]
 for i in ids.size():
  var k:int=qa.w.Ids.unit(ids[i])
  var row:Array=hud.portrait_art(false,k)
  qa.check(row[0]==sheets[i] and row[3]==cells[i] and hud.photo(row[0])!=null,"portrait "+ids[i])
  kinds.append(k)
 var proof:=draw_icons.bind(hud,states,kinds)
 hud.draw.connect(proof)
 await qa.shot("status-portraits")
 hud.draw.disconnect(proof)
 hud.queue_redraw()

# Use the HUD's own atlas sampling at the size of a status, a selection and the large portrait.
func draw_icons(hud,states:Array,kinds:Array)->void:
 hud.begin()
 var scale:float=minf(hud.span.x/1140.,hud.span.y/610.)
 hud.zoomed(scale)
 hud.place((hud.wide-1060.)*.5,(hud.tall-510.)*.5)
 var box:=Rect2(0.,0.,1060.,510.)
 hud.draw_rect(box,Color(hud.BASE,.96))
 hud.rim(box,hud.GOLD,1.)
 for i in states.size():
  var x:=150.+i*190.
  var id:String="status:"+states[i]
  hud.icon(id,Rect2(x-62.,30.,78.,78.))
  hud.icon(id,Rect2(x+26.,85.,23.,23.))
 hud.line(40.,137.,980.)
 for i in kinds.size():
  var x:=130.+i%6*160.
  var y:=164.+floori(i/6.)*166.
  hud.portrait(false,kinds[i],Rect2(x-60.,y,92.,92.))
  hud.portrait(false,kinds[i],Rect2(x+38.,y+62.,30.,30.))
  var label:String=hud.game.catalog.units[kinds[i]].name
  hud.tx(hud.fit(label,155.,13),x,y+116.,13,hud.INK,hud.title,true)

func ruins(qa,home:Vector2)->void:
 var w=qa.w
 var fixture:Dictionary=JSON.parse_string(qa.game.sim.snapshot())
 var s:Dictionary=fixture.state
 qa.clear_wild(s,35.)
 var keep:Dictionary=s.sites.filter(func(b):return b.seat==qa.game.s.seat).front()
 var here:=home.floor()+Vector2(.5,-9.5)
 for i in 4:
  var b:=keep.duplicate(true)
  var id:="house" if i<2 else "swall"
  b.k="core:"+id if keep.k is String else w.Ids.site(id)
  s.next_id+=1
  b.id=s.next_id
  b.p=[here.x+[-5.,-1.,2.,4.][i],here.y]
  b.hp=w.rules.buildings[w.Ids.site(id)].hp
  b.crew=[]
  b.left=0
  b.duration=0
  s.sites.append(b)
 if not qa.write_fixture(fixture):
  qa.check(false,"site fixture")
  return
 if not qa.game.hud.clear_view:qa.hotkey(KEY_F10)
 await qa.step(1)
 await qa.wait_for(qa.sites_shown,"finished timber buildings and stone walls")
 var group:Array=qa.game.s.sites.filter(func(b):return b.id>s.next_id-4)
 if group.size()!=4:
  qa.check(false,"four sites in collapse check")
  return
 await replace(qa,here,group,s.next_id)

func replace(qa,here:Vector2,group:Array,last:int)->void:
 var town=qa.w.works
 await qa.view("intact",here,14.)
 var snap:String=qa.game.sim.snapshot()
 for b in group:town.fall(b.id)
 town.foundation(group[0])
 qa.check(town.ruins.size()==3,"replacement cancels a fall immediately")
 advance_effects(qa,70)
 var piles=town.debris
 qa.check(piles.scraps.size()==3 and town.ruins.is_empty(),"collapse leaves only low piles")
 qa.check(piles.batches[0].visible_instance_count==1 and piles.batches[1].visible_instance_count==2,"wood and stone")
 await qa.view("rubble",here,14.)
 await qa.view("rubble-detail",here+Vector2(1.35,0.),7.)
 var rebuilt:Dictionary=group[1].duplicate()
 rebuilt.id+=10000
 rebuilt.progress=.31
 var standing:Array=qa.game.s.sites.filter(func(b):return b.id<=last-4)
 town.update(standing+[rebuilt])
 qa.check(piles.scraps.size()==2 and piles.batches[0].visible_instance_count==0,"foundation clears only its plot")
 await qa.view("rebuilt",here,14.)
 advance_effects(qa,125)
 qa.check(piles.scraps.is_empty() and piles.batches[1].visible_instance_count==0,"all rubble settles")
 qa.check(qa.game.sim.snapshot()==snap,"model changes leave the match intact")
 await qa.view("cleared",here,14.)

# The match is frozen. Give collapse dust the same time as the debris, including on a paused review frame.
func advance_effects(qa,steps:int)->void:
 var town=qa.w.works
 var state:Dictionary=qa.w.current
 var paused:bool=state.get("paused",false)
 if paused:state.paused=false
 for i in steps:
  town.crumble(.05)
  town.spirit.animate(town.stamped+i*.05,.05)
 if paused:state.paused=true
