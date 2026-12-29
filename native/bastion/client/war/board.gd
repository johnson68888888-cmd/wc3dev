# Siege status and close-up controls. No extra simulation or page-specific timers.
extends "res://war/chapter.gd"
const GEMS=[Color("#74e2b8"),Color("#aaa7ff"),Color("#ed8292"),Color("#f6ac5f"),Color("#eb8348")]
var follow:=-1
# Where the hero's dock ends, so the next panel starts below it.
var dock_low:=0.
var clear_view:=false
var move_notes:={}

func banner()->String:
 if state.war.mode==1:return tr("五灾同击")
 if state.war.mode==2:return tr("五灾实战")
 if state.matchup>0:return tr("首领演练")
 if state.trial:return tr("英雄演练")
 if state.company.multiple:
  if state.company.war:return tr("混战加尸潮") if state.company.wave else tr("城主混战")
  return tr("合作守城")
 return tr("万军演练") if state.heavy else tr("孤城守卫战")

func siege_bar()->void:
 if state.war.mode==0:
  chapter_list(0. if state.company.watch else dock_low)
  return
 left_side()
 var top:=maxf(50.,dock_low+4.)
 var panel:=Rect2(10,top,186,274)
 frame(panel)
 tx(tr("五大灾厄"),24,top+22,16,TITLE,title)
 btn("panout",tr("全景 F4"),Rect2(124,top+9,62,25))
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
   tx(tr("已击退"),62,y+29,12,FAINT)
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
  info.append(tr("正在施放    {0}").format([c.name]) if casting_now else (tr("大招冷却    {0} 秒").format([
   ceili(a.cd*.05)]) if a.cd>0 else tr("大招就绪")))
  info.append(move.name)
  if not move_notes.has(move.note):move_notes[move.note]=split_words(move.note)
  info.append_array(move_notes[move.note])
  info.append(tr("累计命中 {0}    造成伤害 {1}").format([int(state.war.strikes[i]),int(state.war.wounds[i])]))
  info.append(tr("点击跟随   F4 全景   {0} 隐藏界面").format([key_text("bare")]))
  note("boss%d"%i,box,info)

func ancient_title(a:Dictionary)->void:
 var d:Dictionary=rules.units[a.k]
 var list:Array=rules.wild.fire if a.kind=="core:caldera" else rules.wild.stag
 var color:Color=UP if a.ally else (WARM if a.kind=="core:caldera" else Color("#dd7476"))
 var ability:String=list[a.slot].name if a.slot>=0 else ""
 if state.matchup>0 and not a.ally:
  plaque(320.,64.)
  tx(d.name,730,20,17,TITLE,title,true)
  tx(ability if ability!="" else (tr("火焰光环") if a.kind=="core:caldera" else tr("噬血之心")),872,20,15,color,title,true)
  gauge(Rect2(662,39,276,13),a.hp,[color,color.darkened(.55)])
  var help:=[d.name+"    %d%%"%ceili(a.hp*100)]
  help.append(tr("持续灼烧身边的敌人") if a.kind=="core:caldera" else tr("周围敌军减速，受到的治疗减半"))
  for i in 3:
   var label:String=list[i].name
   if i==a.slot:help.append(tr("{0}    施放中").format([label]))
   elif a.ready[i]>state.step:help.append(tr("{0}    {1} 秒").format([label,ceili((a.ready[i]-state.step)*.05)]))
   else:help.append(label)
  note("block",Rect2(650,1,291,61),help)
  return
 if ability=="":return
 var pos:=Vector2(a.p[0],a.p[1])
 var pt:Vector2=map_view.pixel(pos,d.height*d.scale[0]+.23)
 if not on_field(pt) or pt.x<62 or pt.x>wide-62.:return
 tx(ability,pt.x,pt.y-13,18,color,title,true)
 bar(Rect2(pt.x-57,pt.y+3,114,9),a.hp,color)

func split_progress()->void:
 plaque(292.,72.)
 var list:Array=state.company.columns
 for i in list.size():
  var c:Dictionary=list[i]
  var y:=20+i*28
  var row:Dictionary=state.console.fronts.rows[i]
  var last:bool=row.last
  var due:bool=row.active or last
  tx(tr("{0}路").format([BEARINGS[int(c.side)]]),672,y,15,GOLD,title)
  tx(tr("最终波") if last else tr("第 {0} 波").format([int(c.number+(0 if due else 1))]),790,y,16,TITLE,title,true)
  rtx(tr("迎战") if due else clock_text(c.next+19),928,y,17,EMBER if due or c.next<=400 else INK,
   title if due else numbers)
  note("block",Rect2(654,y-14,292,28),[march_note(i,[])])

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

func day_note()->Array:
 var cycle:Dictionary=rules.climate.night
 var tips:=[tr("夜晚") if state.night else tr("白天")]
 if state.company.wave:tips.append(tr("尸潮到来前 {0} 秒入夜，开战 {1} 秒后天亮").format([int(cycle.dusk),int(cycle.len)]))
 if state.night:
  tips.append(tr("尸群移速 +{0}%    伤害 +{1}%").format([roundi((cycle.spd-1.)*100.),roundi((cycle.dmg-1.)*100.)]))
  tips.append(tr("夜间视野 {0}%    火光下恢复正常").format([roundi(state.sight*100.)]))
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
  var words:=tr("{0} 座城池存续").format([int(state.company.cities)])
  if drill:words=tr("守军 {0}      敌军 {1}").format([int(state.allies),int(state.foes)])
  if drill and state.company.wave:
   var last_one:bool=state.console.fronts.rows[0].last
   words+="      "+(tr("最终波") if last_one else tr("第 {0} 波  {1}").format([int(state.wave+1),clock_text(state.next+19)]))
  tx(words,800,43,13,DIM,body,true)
  note("block",Rect2(650,0,300,58),[banner(),tr("击退全部来敌") if drill else tr("摧毁所有敌对城主的指挥中心")])
  return
 if state.company.columns.size()>1:
  split_progress()
  return
 var battle:Dictionary=state.console.fronts.rows[0]
 var last:bool=battle.last
 var close:bool=not last and battle.next.warn
 var c:=Vector2(800,55)
 for i in 4:draw_circle(c,69.+i*3.,Color(0,0,0,.1),true,-1.,true)
 draw_circle(c,68.,Color.BLACK,true,-1.,true)
 draw_texture_rect(disc,Rect2(c-Vector2(67,67),Vector2(134,134)),false)
 # The last half minute beats in red.
 if close:draw_circle(c,64.,Color(EMBER,.07+.06*sin(state.step*.05*TAU)),true,-1.,true)
 draw_arc(c,66.,0.,TAU,128,Color(EMBER if close else GOLD,.8),1.4,true)
 draw_arc(c,60.,0.,TAU,128,Color(GOLD,.16),1.,true)
 var mark:=chapter_clock(battle)
 tx(mark[0],800,35,12,TITLE,title,true)
 tx(mark[1],800,58,24 if last else 27,EMBER if last or close else INK,title if last else numbers,true)
 sky_mark(Vector2(786,82))
 tx(tr("夜晚") if state.night else tr("白天"),795,82,11,BLUE if state.night else DIM)
 note("block",Rect2(735,0,130,120),[march_note(0,day_note().slice(1))])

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
