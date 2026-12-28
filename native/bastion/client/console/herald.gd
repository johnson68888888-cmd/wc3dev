# What the player is told: the message log, the marks of what just happened, the night's title and the roving camera.
# Everything is read off two neighbouring states, so it needs nothing from the rules.
extends "res://tactics/company.gd"
const REALMS={"canyon":["熔岩峡谷","焚山之主"],"grove":["荆棘古林","荆冠鹿王"],"court":["沉没王庭","深渊女帝"],
 "sky":["苍穹神庭","苍翼龙皇"],"arcane":["万象奥庭","万法之主"]}
const SIDES=["北","东","南","西"]
const HERALD_MS=5600
const RENAMED={"locate":"focus"}
# The key shown in tips and on the card.
func key_of(id:String)->String:
 return "Enter" if id=="messages" else key_text(RENAMED.get(id,id))

# [clock, words, tone, place, whether it belongs to scouting]
var chronicle:=[]
var chronicle_open:=false
var chronicle_page:=0
# Rings on the small map: [place, step].
var alarms:=[]
var seen:={}
var entered:={}
var herald:={}
var roving:=false
var rove_goal:=Vector2.ZERO
var rove_last:=Vector2.ZERO
var rove_at:=0

func say(words:String,tone:="",place=null)->void:
 super(words,tone,place)
 if game.mode=="battle":record(words,tone,place)

func record(words:String,tone:String,place,scouting:=false)->void:
 var clock:String=clock_text(game.s.step) if not game.s.is_empty() else "0:00"
 if not chronicle.is_empty() and chronicle.back()[1]==words:chronicle.pop_back()
 chronicle.append([clock,words,tone,place,scouting])
 if chronicle.size()>100:chronicle.pop_front()

func scout(words:String,tone:String,place)->void:
 super.say(words,tone,place)
 record(words,tone,place,true)

func proclaim(kicker:String,head:String,kinds:Array,filler:="",won:=false)->void:
 herald={"kicker":kicker,"title":head,"kinds":kinds,"filler":filler,"won":won,"start":Time.get_ticks_msec()}

func alarm(p:Vector2,words:String)->void:
 for a in alarms:
  if state.step-a[1]<160 and p.distance_to(a[0])<22.:return
 alarms.append([p,state.step])
 if alarms.size()>6:alarms.pop_front()
 scout(words,"bad",p)

func realm_rows()->Array:
 if state.trip==null:return []
 var key=state.trip.key
 if key is float:return game.catalog.maps[int(key)].layer.get("domains",[])
 for m in game.catalog.maps:
  if m.id==str(key).trim_prefix("core:"):return m.layer.get("domains",[])
 return []

func snapshot()->Dictionary:
 var forts:={}
 for b in state.sites:
  if b.own:forts[b.id]=[b.k,b.hp,b.max,Vector2(b.x,b.z),b.repair]
 return {"step":state.step,"wave":state.wave,"next":state.next,"night":state.night,"forts":forts,"posts":state.outposts,
  "realms":state.console.realms,"king":state.console.king,"coming":state.console.coming,"deaths":state.deaths,
  "waking":state.war.actors.filter(func(a):return rules.war.forms[a.form].clips[a.clip].key in WAKES).map(func(a):return a.id),
  "level":state.leader.level if state.leader!=null else 0,"alive":state.leader!=null and state.leader.id!=0}

func watch_events()->void:
 if not seen.is_empty() and seen.step==state.step:return
 var was:=seen
 seen=snapshot()
 # A new match, a loaded one or a rewind starts a new account.
 if was.is_empty() or state.step<was.step or state.step>was.step+400:
  chronicle.clear()
  alarms.clear()
  entered.clear()
  herald.clear()
  roving=false
  return
 tell_waves(was)
 tell_forts(was)
 tell_realms(was)
 tell_lords(was)
 var h=state.leader
 if h!=null and was.level>0:
  var who:String=rules.units[h.k].name
  if h.level>was.level:say("%s升到了 %d 级"%[who,h.level],"good",Vector2(h.x,h.z))
  if was.alive and h.id==0:say("%s阵亡了，可在英雄祭坛复活"%who,"bad")

# The clips in which one of the five begins to become its second form.
const WAKES=["Shroud","Redden"]
func tell_lords(was:Dictionary)->void:
 for a in state.war.actors:
  if a.id not in seen.waking or a.id in was.waking:continue
  var first:String=rules.units[Ids.lords[a.form]].name
  var second:String=rules.units[Ids.lord_kind(5 if a.form==1 else 6)].name
  say("%s觉醒为%s！"%[first,second],"bad",Vector2(a.p[0],a.p[1]))
  if game.world!=null and not game.world.muted:game.world.scape.cue("cue-wake",Vector3(game.world.focus.x,game.world.elevation(game.world.focus),game.world.focus.y),"room")

func tell_waves(was:Dictionary)->void:
 if not state.company.wave:return
 var last:bool=state.wave>=rules.waves
 var next_last:bool=state.wave+1>=rules.waves
 if state.wave>was.wave:
  var total:int=was.coming if was.coming!=null else 0
  if last:say("最终尸潮！四面八方 %d 只僵尸，尸王亲临！"%total,"bad")
  else:say("第 %d 波从%s面来袭（%d 只）"%[state.wave,SIDES[current_bearing()],total],"warn")
 var warn:float=rules.wave.warnBefore*20.
 if not last and was.next>warn and state.next<=warn and state.wave==was.wave:
  say("最终尸潮将在 %d 秒后到来……"%rules.wave.warnBefore if next_last else "第 %d 波尸潮将在 %d 秒后到来"%[state.wave+1,rules.wave.warnBefore],"warn")
 if state.night and not was.night and not last:
  var k:int=state.wave+1
  var elites:Dictionary=rules.climate.elites
  var kinds:=[]
  if next_last:kinds.append(rules.units[Ids.unit("plague-king")].name)
  elif k%int(elites.champEvery)==0:kinds.append(rules.units[Ids.unit("champion")].name)
  if k>=elites.from:kinds.append(rules.units[Ids.unit("elite")].name)
  if k>=rules.climate.spit.from and kinds.size()<3:kinds.append(rules.units[Ids.unit("spitter")].name)
  proclaim("夜幕降临","最终尸潮将至" if next_last else "第 %d 波尸潮将至"%k,kinds,"混在尸群中" if not kinds.is_empty() else "")
  say("最后的长夜降临了……" if next_last else "夜幕降临：尸群更快更凶，视野缩小"+("，精英混在尸潮里" if k>=elites.from else ""),"warn")
 if was.night and not state.night and not last:say("天亮了，尸潮退去：趁白天去清剿野怪营地","good")
 if was.king==null and state.console.king!=null:say("尸王出现了！","warn",Vector2(state.console.king.p[0],state.console.king.p[1]))

func tell_forts(was:Dictionary)->void:
 for id in was.forts:
  var b:Array=was.forts[id]
  if not seen.forts.has(id):
   # A building the player takes down goes at any health. One that falls was nearly gone.
   if b[1]<b[2]*.25 and id!=removing:scout("%s被摧毁"%rules.buildings[b[0]].name,"warn",b[3])
  elif seen.forts[id][1]<b[1]-1.:alarm(b[3],"%s正在遭到攻击"%rules.buildings[b[0]].name)
var removing:=0

func tell_realms(was:Dictionary)->void:
 var rows:Array=map_view.field.monuments.rows if map_view.field.monuments else []
 for i in mini(rows.size(),mini(was.posts.size(),state.outposts.size())):
  var own:=int(state.outposts[i][0])
  var before:=int(was.posts[i][0])
  var p:=Vector2(rows[i].x,rows[i].z)
  if own==1 and before==0:scout(("打开了" if rows[i].kind=="cache" else "占领了")+rows[i].name,"good",p)
  elif own==0 and before==1:scout(rows[i].name+"被夺走了","warn",p)
 var realms:=realm_rows()
 for i in mini(realms.size(),was.realms.size()):
  var d:Dictionary=realms[i]
  var now:Array=state.console.realms[i]
  var name_text:String=REALMS[d.id][0]
  if now[2] and not entered.has(i):
   entered[i]=true
   scout("进入%s的外围，当地野怪守着这里"%name_text if d.march else "进入%s，%s在领地最深处"%REALMS[d.id],"warn",Vector2(d.x,d.z))
  if now[1] and not was.realms[i][1]:
   proclaim("整片领地已拿下",name_text,[],"",true)
   scout("拿下整片%s！"%name_text,"good",Vector2(d.x,d.z))

# How strongly the title shows now. It clears itself after its time.
func herald_force()->float:
 if herald.is_empty():return 0.
 var t:float=(Time.get_ticks_msec()-herald.start)/float(HERALD_MS)
 if game.qa and t<.9:t=.4
 if t>=1.:
  herald.clear()
  return 0.
 again()
 return clampf(minf(t/.1,(1.-t)/.2),0.,1.)

# A breathing blood-dark edge. It lies under the panels, so the console stays readable while the horde comes.
var blood:GradientTexture2D
var haze:GradientTexture2D
func herald_shade()->void:
 var a:=herald_force()
 if a<=0. or herald.won:return
 if blood==null:
  blood=radial([[0.,Color("#a3150b00")],[.52,Color("#a3150b00")],[.72,Color("#a3150b38")],[1.,Color("#120100d9")]])
  haze=radial([[0.,Color("#1201008c")],[1.,Color("#12010000")]])
 seat(0,0)
 var breath:=.86+.14*cos(Time.get_ticks_msec()/2400.*PI)
 draw_texture_rect(blood,Rect2(-wide*.25,-tall*.25,wide*1.5,tall*1.4),false,Color(1,1,1,a*breath))
 draw_texture_rect(haze,Rect2(wide*.08,tall*.25,wide*.84,210.),false,Color(1,1,1,a))

# The night's title in blood red. Good news comes in gold and without the dark edge.
func herald_banner()->void:
 var a:=herald_force()
 if a<=0.:return
 seat(0,0)
 var x:=wide*.5
 var y:=tall*.25+16.
 var hush:=Color("#c9b795",a)
 var spaced:=" ".join(Array(herald.kicker.split("")))
 tx(spaced,x,y,14,hush,title,true)
 var half:=width_of(spaced,14,title)*.5+14.
 across(Rect2(x-half-100,y,100,1),Color(hush,0.),Color(hush,.8*a))
 across(Rect2(x+half,y,100,1),Color(hush,.8*a),Color(hush,0.))
 var n:=63 if herald.won else 87
 var face_now:Font=title if herald.won else brush
 var ink:=Color("#ffdd00",a) if herald.won else Color("#a3150b",a)
 y+=66.
 var w:=width_of(herald.title,n,face_now)
 var base:=Vector2(x-w*.5,y+n*.35)
 draw_string(face_now,base+Vector2(3.4,4.2),herald.title,HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color("#120100",a))
 draw_string(face_now,base,herald.title,HORIZONTAL_ALIGNMENT_LEFT,-1,n,ink)
 if herald.kinds.is_empty():return
 y+=70.
 var bone:=Color("#d4c4a6",a)
 var total:=0.
 for word in herald.kinds:total+=width_of(word,27,brush)+34.
 total+=width_of(herald.filler,13)-6.
 var at_x:=x-total*.5
 for i in herald.kinds.size():
  tx(herald.kinds[i],at_x,y,27,bone,brush)
  at_x+=width_of(herald.kinds[i],27,brush)+17.
  if i<herald.kinds.size()-1:jewel(at_x,y,4.,Color("#8e1a0c",a))
  at_x+=17.
 tx(herald.filler,at_x-6.,y+2.,13,Color("#8f7f76",a),title)

# The last lines at the right edge. A line with a place takes the camera there.
func chronicle_panel()->void:
 if not chronicle_open:return
 right_side()
 var rows:=chronicle.filter(func(m):return m[4]==(chronicle_page==1))
 rows=rows.slice(-14)
 rows.reverse()
 var box:=Rect2(1275,53,317,52.+maxf(1.,rows.size())*21.)
 frame(box)
 note("block",box)
 for i in 2:
  var name_text:String=["消息记录","侦察与敌情"][i]
  chip("chronicle%d"%i,name_text,Rect2(1285+96*i,61,92,24),chronicle_page==i)
 icon_btn("messages","control:messages",Rect2(1561,61,23,24),true,[{"t":"收起"}])
 if rows.is_empty():tx("暂无消息",1433,103,12,FAINT,body,true)
 for i in rows.size():
  var m:Array=rows[i]
  var row:=Rect2(1281,93+21*i,305,21)
  var far:bool=m[3]!=null
  if far:
   note("recall%d_%d"%[roundi(m[3].x*2),roundi(m[3].y*2)],row,[{"t":"点击定位"}])
   if row.has_point(pointer):draw_rect(row,Color(1.,.9,.7,.07))
  tx(m[0],1287,row.get_center().y,11,FAINT,numbers)
  tx(fit(m[1],248,11),1328,row.get_center().y,11,TONES[m[2]])

# The awake enemy nearest to the keep.
func threat()->Vector2:
 var home:=Vector2(state.home[0],state.home[1])
 var best:=INF
 var spot:=home
 var dots:PackedFloat32Array=game.sim.batch(-3)
 var n:=floori(dots.size()/3.)
 var stride:=maxi(1,ceili(n/900.))
 for i in range(0,n,stride):
  if friendly_seat(int(dots[i*3+2])):continue
  var p:=Vector2(dots[i*3],dots[i*3+1])
  var d:=p.distance_squared_to(home)
  if d<best:
   best=d
   spot=p
 return spot

func friendly_seat(id:int)->bool:
 if id==int(state.seat):return true
 return state.company.multiple and state.company.flags[id].ally

# Turns to where the fight is. Any other move of the camera ends it.
func rove()->void:
 if not roving:return
 if rove_last!=Vector2.INF and map_view.focus.distance_to(rove_last)>.5:
  roving=false
  return
 var now:=Time.get_ticks_msec()
 if now-rove_at>2500:
  rove_at=now
  var home:=Vector2(state.home[0],state.home[1])
  rove_goal=home
  for a in alarms:
   if state.step-a[1]<200:rove_goal=a[0]
  if rove_goal==home and state.foes>0:
   var spot:=threat()
   if spot.distance_to(home)<60.:rove_goal=spot.lerp(home,.3)
 if map_view.focus.distance_to(rove_goal)>.4:
  map_view.focus=map_view.focus.lerp(rove_goal,.06)
  map_view.camera_update()
 rove_last=map_view.focus

var round_trip:={}
# Each click goes on to the next building of a kind.
func next_site(tag:String,want:Callable)->void:
 var list:Array=state.sites.filter(func(b):return b.own and want.call(b))
 if list.is_empty():return
 var i:int=posmod(round_trip.get(tag,-1)+1,list.size())
 round_trip[tag]=i
 game.order({"op":"pick","id":int(list[i].id)})
 game.controls.tracking([list[i].x,list[i].z])

func design(b:Dictionary)->Dictionary:
 return plan_for(b.k,b.tier)

func company_action(id:String)->bool:
 var home:=[game.s.home[0],game.s.home[1]]
 match id:
  "messages":
   chronicle_open=not chronicle_open
   deputy_open=false
  "chronicle0","chronicle1":chronicle_page=int(id.right(1))
  "roam":
   roving=not roving
   rove_at=0
   rove_last=Vector2.INF
   follow=-1
   if roving:super.say("观战镜头已开启，移动镜头退出")
  "seek_gold":next_site(id,func(b):return design(b).income[0]>0)
  "seek_wood":next_site(id,func(b):return b.k==Ids.site("saw") or b.k==Ids.site("cc") and not has_site("saw"))
  "seek_pop":next_site(id,func(b):return b.k==Ids.site("house") or not design(b).train.is_empty())
  "seek_hurt":next_site(id,func(b):return b.progress>=1. and b.hp<b.max)
  "seek_foe":
   var p:=threat()
   game.controls.tracking([p.x,p.y])
  "alert":game.controls.home_key()
  "locate":
   if game.s.orders.inspect!=null:game.controls.tracking(game.s.orders.inspect.pos)
   elif not site.is_empty():game.controls.tracking([site.x,site.z])
   elif game.s.count>0:game.controls.tracking(game.s.orders.center)
  "mend_all":mend_all()
  "repair":
   if not site.is_empty():return super(id)
   mend_all()
  _:
   if id.begins_with("aide"):set_deputy(int(id.right(1)))
   elif id.begins_with("recall"):
    var parts:=id.substr(6).split("_")
    game.controls.tracking([int(parts[0])*.5,int(parts[1])*.5])
   else:
    if id=="remove":removing=int(game.s.selected)
    return super(id)
 return true

func has_site(key:String)->bool:
 return state.sites.any(func(b):return b.own and b.k==Ids.site(key))

func mend_all()->void:
 var bill:Array=game.s.console.bill
 if bill[0]==0:
  say("当前所有建筑完好无损" if bill[3]==0 else "受损建筑都在修理中")
  return
 var done:=0
 var gold:float=game.s.gold
 var wood:float=game.s.wood
 for b in game.s.sites:
  if not b.own or b.progress<1. or b.hp>=b.max or b.repair:continue
  var cost:=mend_cost(b)
  if cost[0]>gold or cost[1]>wood:continue
  gold-=cost[0]
  wood-=cost[1]
  done+=1
  game.order({"op":"repair","site":int(b.id)})
 if done==0:say("修理资源不足","warn")
 else:say("开始修理 %d 处建筑"%done,"good")

func mend_cost(b:Dictionary)->Array:
 var d:Dictionary=rules.studies.capital if b.k==Ids.site("cc") else rules.buildings[b.k]
 var part:float=(1.-b.hp/b.max)*rules.build.repairCost
 return [ceili(d.gold*part),ceili(d.wood*part)]
