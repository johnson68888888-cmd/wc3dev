# Siege status and close-up controls. No extra simulation or page-specific timers.
extends "res://city/forts.gd"
const GEMS=[Color("#74e2b8"),Color("#aaa7ff"),Color("#ed8292"),Color("#f6ac5f"),Color("#eb8348")]
var follow:=-1
# Where the hero's dock ends, so the next panel starts below it.
var dock_low:=0.
var clear_view:=false
var move_notes:={}

func clock_text(ticks:float)->String:
 var secs:=floori(ticks/20.)
 return "%d:%02d"%[floori(secs/60.),secs%60]

func banner()->String:
 if state.war.mode==1:return "五灾同击"
 if state.war.mode==2:return "五灾实战"
 if state.matchup>0:return "首领演练"
 if state.trial:return "英雄演练"
 if state.company.multiple:
  if state.company.war:return "混战加尸潮" if state.company.wave else "城主混战"
  return "合作守城"
 return "万军演练" if state.heavy else "孤城守卫战"

func siege_bar()->void:
 if state.war.mode==0:return
 left_side()
 var top:=maxf(50.,dock_low+4.)
 var panel:=Rect2(10,top,186,274)
 frame(panel)
 tx("五大灾厄",24,top+22,16,TITLE,title)
 btn("panout","全景 F4",Rect2(124,top+9,62,25))
 rule(22,top+42,162)
 for i in 5:
  var d:Dictionary=rules.war.forms[i]
  var a:Dictionary={}
  for boss in state.war.actors:
   if Ids.lord_of(boss.form)==i:a=boss
  if not a.is_empty():d=rules.war.forms[a.form]
  var y:=top+48+i*44
  var box:=Rect2(16,y,174,42)
  var alive:bool=not a.is_empty() and a.hp>0
  var hot:=box.has_point(pointer)
  if hot or follow==i:
   across(box,Color(.91,.66,.353,.18),Color(.91,.66,.353,.02))
   if follow==i:draw_rect(Rect2(16,y,2,42),WARM)
  portrait(false,Ids.lord_kind(i if a.is_empty() else a.form),Rect2(22,y+4,33,33),alive)
  var name_text:String=d.name.get_slice("·",d.name.count("·"))
  tx(name_text,62,y+11,13,LIGHT if hot else (INK if alive else FAINT),title)
  if not alive:
   tx("已击退",62,y+29,12,FAINT)
   continue
  var c:Dictionary=d.clips[a.clip]
  var move:Dictionary=d.clips[3]
  # Going below or waking up has no name of its own.
  var casting_now:bool=a.clip>=3 and c.has("name")
  var ratio:float=a.hp/a.max
  gauge(Rect2(62,y+21,122,8),ratio,[GEMS[i],GEMS[i].darkened(.55)])
  if casting_now:bar(Rect2(63,y+32,120,4),(state.step-a.start)*.05/c.seconds,WARM)
  rtx("%d%%"%ceili(ratio*100),184,y+11,11,DIM,numbers)
  if not hot:
   note("boss%d"%i,box)
   continue
  var info:=[name_text+"    %d / %d"%[ceili(a.hp),a.max]]
  info.append("正在施放    "+c.name if casting_now else ("大招冷却    %d 秒"%ceili(a.cd*.05) if a.cd>0 else "大招就绪"))
  info.append(move.name)
  if not move_notes.has(move.note):move_notes[move.note]=split_words(move.note)
  info.append_array(move_notes[move.note])
  info.append("累计命中 %d    造成伤害 %d"%[state.war.strikes[i],state.war.wounds[i]])
  info.append("点击跟随   F4 全景   "+key_text("bare")+" 隐藏界面")
  note("boss%d"%i,box,info)

func ancient_title(a:Dictionary)->void:
 var d:Dictionary=rules.units[a.k]
 var list:Array=rules.wild.fire if a.kind=="core:caldera" else rules.wild.stag
 var color:Color=UP if a.ally else (WARM if a.kind=="core:caldera" else Color("#dd7476"))
 var ability:String=list[a.slot].name if a.slot>=0 else ""
 if state.matchup>0 and not a.ally:
  plaque(320.,64.)
  tx(d.name,730,20,17,TITLE,title,true)
  tx(ability if ability!="" else ("火焰光环" if a.kind=="core:caldera" else "噬血之心"),872,20,15,color,title,true)
  gauge(Rect2(662,39,276,13),a.hp,[color,color.darkened(.55)])
  var help:=[d.name+"    %d%%"%ceili(a.hp*100)]
  help.append("持续灼烧身边的敌人" if a.kind=="core:caldera" else "周围敌军减速，受到的治疗减半")
  for i in 3:
   help.append(list[i].name+("    施放中" if i==a.slot else ("    %d 秒"%ceili((a.ready[i]-state.step)*.05) if a.ready[i]>state.step else "")))
  note("block",Rect2(650,1,291,61),help)
  return
 if ability=="":return
 var pos:=Vector2(a.p[0],a.p[1])
 var pt:Vector2=map_view.pixel(pos,d.height*d.scale[0]+.23)
 if not on_field(pt) or pt.x<62 or pt.x>wide-62.:return
 tx(ability,pt.x,pt.y-13,18,color,title,true)
 bar(Rect2(pt.x-57,pt.y+3,114,9),a.hp,color)

const BEARINGS=["北","东","南","西"]
func split_progress()->void:
 plaque(292.,72.)
 var list:Array=state.company.columns
 for i in list.size():
  var c:Dictionary=list[i]
  var y:=20+i*28
  var last:bool=c.number>=rules.waves
  var due:bool=c.active or last
  tx(BEARINGS[int(c.side)]+"路",672,y,15,GOLD,title)
  tx("最终波" if last else "第 %d 波"%int(c.number+(0 if due else 1)),790,y,16,TITLE,title,true)
  rtx("迎战" if due else clock_text(c.next+19),928,y,17,EMBER if due or c.next<=400 else INK,title if due else numbers)
 note("block",Rect2(654,0,292,72),["两路尸潮","各有 %d 波，倒计时独立。"%rules.waves])

func current_bearing()->int:
 var side:=int(state.direction)
 var time:=0
 for column in state.company.columns:
  if column.start>time:
   side=int(column.side)
   time=int(column.start)
 return side

func plaque(w:float,h:float)->void:
 strip(800.-w*.5,w,h)

func sky_mark(c:Vector2)->void:
 if state.night:
  draw_circle(c,5.,BLUE,true,-1.,true)
  draw_circle(c+Vector2(2.6,-1.6),4.4,Color("#0b0a0b"),true,-1.,true)
 else:sun_mark(c,DIM)

func sun_mark(c:Vector2,col:Color)->void:
 draw_circle(c,2.8,col,true,-1.,true)
 for j in 8:draw_line(c+Vector2.from_angle(j*PI*.25)*4.2,c+Vector2.from_angle(j*PI*.25)*6.,col,1.2,true)

# What the next wave brings, from the same tables the simulation reads.
func wave_note()->Dictionary:
 var w:Dictionary=rules.wave
 var k:int=state.wave+1
 var last:bool=k>=rules.waves
 var h:Dictionary={"t":"第 %d 波 · 共 %d 波"%[mini(k,rules.waves),rules.waves],"sub":"夜晚" if state.night else "白天","lines":[],"rows":[]}
 if k>rules.waves:
  h.lines.append("最终波已来袭")
  return h
 if state.console.coming!=null:h.rows.append(["僵尸","%d 只"%state.console.coming])
 h.rows.append(["生命","×%.2f"%(1.+(k-1)*w.hpPerWave)])
 h.rows.append(["攻击","×%.2f"%(1.+(k-1)*w.dmgPerWave)])
 for row in [["快跑者",w.runners],["胖子",w.fats]]:
  h.rows.append([row[0],"%d%%"%roundi(100.*(0. if k<row[1].from else row[1].base+(k-row[1].from)*row[1].perWave))])
 h.lines.append("四面围攻，尸王随后登场" if last else ("两个方向来袭" if k>=w.twoSidesFrom else "单个方向来袭"))
 h.lines.append_array(day_note().slice(1))
 return h

func day_note()->Array:
 var cycle:Dictionary=rules.climate.night
 var tips:=["夜晚" if state.night else "白天"]
 if state.company.wave:tips.append("尸潮到来前 %d 秒入夜，开战 %d 秒后天亮"%[cycle.dusk,cycle.len])
 if state.night:
  tips.append("尸群移速 +%d%%    伤害 +%d%%"%[roundi((cycle.spd-1.)*100.),roundi((cycle.dmg-1.)*100.)])
  tips.append("夜间视野 %d%%    火光下恢复正常"%roundi(state.sight*100.))
 return tips

# The round plaque holds the wave, its countdown and the time of day. Drills and wars get a plain one.
func wave_info()->void:
 if state.matchup>0:
  for a in state.ancients:
   if not a.ally:ancient_title(a)
  return
 var drill:bool=state.trial or state.heavy or state.war.mode>0
 if drill or not state.company.wave:
  plaque(300.,58.)
  tx(banner(),800,20,18,TITLE,title,true)
  var words:="%d 座城池存续"%state.company.cities
  if drill:words="守军 %d      敌军 %d"%[state.allies,state.foes]
  if drill and state.company.wave:
   var last_one:bool=state.wave>=rules.waves
   words+="      "+("最终波" if last_one else "第 %d 波  %s"%[state.wave+1,clock_text(state.next+19)])
  tx(words,800,43,13,DIM,body,true)
  note("block",Rect2(650,0,300,58),[banner(),"击退全部来敌" if drill else "摧毁所有敌对城主的指挥中心"])
  return
 if state.company.columns.size()>1:
  split_progress()
  return
 var last:bool=state.wave>=rules.waves
 var close:bool=state.next<=rules.wave.warnBefore*20. and not last
 var c:=Vector2(800,55)
 for i in 4:draw_circle(c,69.+i*3.,Color(0,0,0,.1),true,-1.,true)
 draw_circle(c,68.,Color.BLACK,true,-1.,true)
 draw_texture_rect(disc,Rect2(c-Vector2(67,67),Vector2(134,134)),false)
 # The last half minute beats in red.
 if close:draw_circle(c,64.,Color(EMBER,.07+.06*sin(state.step*.05*TAU)),true,-1.,true)
 draw_arc(c,66.,0.,TAU,128,Color(EMBER if close else GOLD,.8),1.4,true)
 draw_arc(c,60.,0.,TAU,128,Color(GOLD,.16),1.,true)
 tx("最终波" if last else "第 %d 波"%[state.wave+1],800,35,12,TITLE,title,true)
 tx("尸王" if last else clock_text(state.next+19),800,58,24 if last else 27,EMBER if last or close else INK,title if last else numbers,true)
 sky_mark(Vector2(786,82))
 tx("夜晚" if state.night else "白天",795,82,11,BLUE if state.night else DIM)
 note("block",Rect2(735,0,130,120),[wave_note()])

func cast_titles()->void:
 if not state.matchup:
  for a in state.ancients:ancient_title(a)
 for a in state.war.actors:
  if a.clip<3 or a.hp<=0:continue
  var f:Dictionary=rules.war.forms[a.form]
  var c:Dictionary=f.clips[a.clip]
  var pt:Vector2=map_view.pixel(Vector2(a.p[0],a.p[1]),f.tall+.46)
  if not on_field(pt) or pt.x<80 or pt.x>wide-80.:continue
  var color:Color=GEMS[Ids.lord_of(a.form)]
  var box:=Rect2(pt.x-69,pt.y-21,138,32)
  if a.clip==3:
   draw_rect(box,Color("#080706cd"))
   tx(c.name,pt.x,pt.y-8,16,color,title,true)
  bar(Rect2(pt.x-63,pt.y+3,126,8),a.hp/a.max,color)
func follow_lord(back:=0.)->void:
 if follow<0:return
 for a in game.s.war.actors:
  if Ids.lord_of(a.form)!=follow:continue
  var p:=Vector2(a.p[0],a.p[1]).lerp(Vector2(a.prev[0],a.prev[1]),back)
  var yaw:=lerp_angle(a.yaw,a.turn,back)
  var look:float=[4.5,2.,2.5,3.4,5.][follow]
  var dest:=p+Vector2(sin(yaw),cos(yaw))*look-Vector2(0.,rules.war.forms[a.form].tall*.19).rotated(-game.world.bearing)
  game.world.focus=dest
  game.world.camera_update()
  return
 follow=-1
