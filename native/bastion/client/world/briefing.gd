# The two full pages around a battle: the briefing while it loads, and the result with the run's figures.
extends "res://world/chooser.gd"
const TIPS=[["unit:firebearer","火炬手 · 范围清群","火炬手投掷的燃烧陶罐能点燃成片尸群，但切忌在木屋与密林紧贴处引燃大火。"],
 ["site:tower","驻防与高地优势","箭塔与指挥中心可进驻士兵安全输出；将远程部队部署在高地坡顶可获得额外射程与伤害。"],
 ["site:altar","白昼清野 · 英雄成长","每波夜幕退去后，派遣英雄与小队清剿野外营地，既能获取金币经验，也能爆出高品质装备。"],
 ["unit:guardsman","盾卫驻守 · 兵种协同","重甲卫士手持盾剑抵挡前排撕咬，配合后排游侠、狙击手与火盆视野，可在黑夜尸潮中稳如磐石。"],
 ["unit:plague-king","终局之战 · 尸王","最后一波由尸王带队，它身边的尸群也会全部压上。留好英雄技能和城内驻军再迎战。"]]
const DRILLS={"arena":["中央练习场","单人演练 · 没有迷雾"],"mass":["万军演练","一万僵尸 · 四千守军"],"five":["五灾同击","五大灾厄同时发动大招"],
 "invasion":["五灾实战","五大灾厄自主交战"]}
const CAUSES=["箭塔","攻城器械","士兵","英雄","技能","其他"]
const QUALITIES=["普通","优秀","稀有","史诗","传说","神话"]

var tip_index:=0
var judged:=""
var verdict:=[]

func wrapped(text:String,limit:float,n:int)->Array:
 return explain("",text,limit*13./n).slice(1)

func loading_page()->void:
 seat(0,0)
 # The page has no clock of its own: a long silence means a new one opened.
 var now:=Time.get_ticks_msec()
 if opened_at==0:
  opened_at=now
  tip_index=randi()%TIPS.size()
 again()
 backdrop(0.,1.04-.04*minf(1.,(now-opened_at)/18000.),.82)
 grad(Rect2(0,tall*.55,wide,tall*.45),Color(.024,.024,.027,0.),Color(.024,.024,.027,.92))
 var campaign:=loading_as=="found"
 var low:=tall-130.
 var story:Array=tale() if campaign and front>=0 else []
 var tip_row:Array=TIPS[tip_index]
 var lines:=[]
 for words in story:lines.append_array(wrapped(words,630.,13))
 if story.is_empty():lines=wrapped(tip_row[2],630.,13)
 var high:=maxf(55.,22.+21.*lines.size())
 var y:=low-high
 var pic:=Rect2(90,y+high*.5-27.5,55,55)
 sock(pic)
 nav_art("site:cc" if not story.is_empty() else tip_row[0],pic.grow(-4))
 tx("本图特色" if not story.is_empty() else tip_row[1],160,y+high*.5-10.5*lines.size(),15,TITLE,title)
 for i in lines.size():tx(lines[i],160,y+high*.5-10.5*lines.size()+22+21*i,13,INK)
 y-=36.7
 var words:=heading_words()
 tx(words[2],90,y-12,16,INK)
 var n:=98
 while width_of(words[1],n,title)>wide-90-80-433-60:n-=4
 for i in 3:draw_string(title,Vector2(90,y-46+i*1.6),words[1],HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color(0,0,0,.6))
 draw_string(title,Vector2(90,y-46),words[1],HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color("#e6d3ab"))
 y-=46.+n*.98
 draw_rect(Rect2(90,y,53,1),Color(GOLD,.5))
 var ex:=155.
 for c in words[0]:
  tx(c,ex,y,13,GOLD,title)
  ex+=19.5
 draw_rect(Rect2(ex+4,y,53,1),Color(GOLD,.5))
 if campaign or loading_as=="load":brief(campaign)
 loading_progress()

func loading_progress()->void:
 # Loading blocks the picture between its stages, so the bar names the stage that runs, never a guess.
 var part:=.12 if not game.world else .62 if game.threaded else .4
 var stage:="载入战场资源…" if not game.world else "布置地图与守军…"
 tx(stage,90,tall-78,13,DIM)
 rtx("%d%%"%roundi(part*100),wide-80,tall-80,23,INK,numbers)
 var bar_box:=Rect2(90,tall-60,wide-170,13.3)
 draw_rect(bar_box,Color(.031,.027,.024,.9))
 rim(bar_box.grow(1.),Color.BLACK)
 rim(bar_box,Color(GOLD,.7))
 var fill:=bar_box.grow(-2.5)
 fill.size.x*=part
 across(Rect2(fill.position,Vector2(fill.size.x*.7,fill.size.y)),Color("#96180a"),WARM)
 across(Rect2(fill.position+Vector2(fill.size.x*.7,0),Vector2(fill.size.x*.3,fill.size.y)),WARM,LIGHT)

# Eyebrow, title and the line under it.
func heading_words()->Array:
 if loading_as=="review":return ["载入回放",game.review_info.name,fit(game.review_file.get_file(),760.,16)]
 if loading_as=="load":return ["载入存档","尸潮孤城","重返孤城防线"]
 if loading_as.begins_with("drill"):
  var k:=int(loading_as.trim_prefix("drill"))
  return ["载入演练",game.unit_names[k],"英雄演练 · "+FOES[opponent]]
 if DRILLS.has(loading_as):return ["载入演练"]+DRILLS[loading_as]
 var d:Dictionary=sheet_maps[region]
 var i:=SIZES.find(int(d.n))
 return ["载入地图",land_title(),"%s %d×%d 米 · %s · 水域%s"%[SCALE_WORDS[i],d.n,d.n,
  RELIEF_WORDS[RELIEF_KEYS.find(d.map.relief)],WATER_WORDS[WATER_KEYS.find(d.map.water)]]]

# A land of the player's own is named after its shape.
func land_title()->String:
 if front>=0:return sheet_maps[front].name
 var l:=own_land
 if l.biome=="snow":return {"citadel":"霜脊孤城","ridge":"凛冬长峡","highland":"冰冠断崖"}.get(l.relief,{"sea":"霜岸孤堡",
  "lakes":"冻湖哨所"}.get(l.water,"凛冬霜原"))
 var sea:bool=l.water=="sea"
 if l.relief=="citadel":return "高台孤城"
 if l.relief=="ridge":return "绝壁海峡" if sea else "铁血峡谷"
 if l.relief=="highland":return "绝壁海砦" if sea else "断崖要塞"
 if sea:return "海角孤城"
 if l.water=="lakes":return "镜湖防线"
 return "幽林孤城" if l.trees in ["lush","dense"] else "荒原孤垒"

func brief(campaign:bool)->void:
 var x:=wide-80.-433.3
 var box:=Rect2(x,71.7,433.3,690. if campaign else 200.)
 frame(box)
 x+=28.3
 tx("战前简报",x,112,27,TITLE,title)
 if not campaign:
  emblem(Vector2(box.get_center().x,180),36.)
  tx("重返孤城防线",box.get_center().x,236,14,DIM,body,true)
  return
 var d:Dictionary=sheet_maps[region]
 rtx("种子 #%d"%d.map.seed,box.end.x-28,116,12,FAINT,body)
 var side:=305.
 var pic:=Rect2(box.get_center().x-side*.5,143,side,side)
 draw_texture_rect(chart,pic,false)
 rim(pic.grow(1.),Color.BLACK)
 rim(pic,Color(GOLD,.65))
 var c:=pic.get_center()+home*side/float(d.n)
 draw_rect(Rect2(c-Vector2.ONE*7.,Vector2.ONE*14.),Color(0,0,0,.85))
 draw_rect(Rect2(c-Vector2.ONE*5.,Vector2.ONE*10.),WARM)
 var dial:=Vector2(pic.end.x+21,163)
 draw_circle(dial,12.,Color(0,0,0,.65),true,-1.,true)
 draw_arc(dial,12.,0.,TAU,40,Color(GOLD,.7),1.,true)
 tx("北",dial.x,dial.y,12,INK,title,true)
 var changed:=changed_rules()
 var facts:=[["难度",game.levels[game.level].name+" ×"+measure(game.levels[game.level].v),true],
  ["尸潮","无尽试炼 · 摧毁主巢" if with_horde and law("endless") else "%d 波 · 约 %d 分钟"%[law("waves"),minutes()] if with_horde
   else "没有",true],
  ["首波",measure(snappedf(law("firstWave")/60.,.1))+" 分钟后" if with_horde else "—",false],["开局",
   "%d 游侠 · %d 金"%[law("startRangers"),law("startGold")],false],
  ["环境","%s · %s"%["雪原" if d.map.biome=="snow" else "温带",FORECAST[sky]],false],["规则","自定义 %d 项"%changed if changed
   else "标准",false]]
 for i in facts.size():
  var fx:=x+(i%2)*197.
  var y:=466.+58.*floori(i/2.)
  if facts[i][2]:draw_rect(Rect2(fx,y,1.7,40),Color("#b0473acc"))
  var tab_x:=10. if facts[i][2] else 0.
  tx(facts[i][0],fx+tab_x,y+8,12,FAINT)
  tx(facts[i][1],fx+tab_x,y+28,14,LIGHT if i==5 and changed else INK)
  draw_rect(Rect2(fx,y+46,179,1),Color(GOLD,.18))
 if not with_horde:return
 var y:=655.
 draw_rect(Rect2(x,y,376,1),Color(GOLD,.25))
 tx("本图尸群",x,y+44,12,FAINT)
 var foes:=horde_kinds()
 for i in foes.size():
  var slot_box:=Rect2(x+64+minf(45.,312./foes.size())*i,y+24,40,40)
  sock(slot_box)
  portrait(false,foes[i],slot_box)

# The kinds a match of this many waves meets, in the order they show up.
func horde_kinds()->Array:
 var kinds:=[Ids.unit("walker-a"),Ids.unit("runner"),Ids.unit("fatty")]
 var c:Dictionary=game.catalog.climate
 var waves:int=law("waves")
 if waves>=int(c.spit.from):kinds.append(Ids.unit("spitter"))
 if waves>=int(c.elites.from):kinds.append(Ids.unit("elite"))
 if waves>int(c.elites.champEvery):kinds.append(Ids.unit("champion"))
 kinds.append(Ids.unit("plague-king"))
 if hell():kinds.append(int(game.catalog.unsealed.hell.father))
 return kinds

func compact(v:float)->String:
 return "%.1f 万"%(v/10000.) if v>=100000. else str(roundi(v))

func joined(names:Array,counts:Array,shape:="%s %s")->String:
 var out:=[]
 for i in counts.size():
  if counts[i]>0:out.append(shape%[names[i] if i<names.size() else str(i),compact(counts[i])])
 return " · ".join(out) if not out.is_empty() else "无"

func judge()->void:
 var stamp_text:="%d-%d"%[int(game.s.step),int(game.s.kills)]
 if judged==stamp_text:return
 judged=stamp_text
 var score:=int(game.s.company.score)
 var fresh:bool=game.s.trip!=null and game.s.company.wave and loading_as=="found" and keep_record(score)
 verdict=[score,fresh]

func result_words()->String:
 var g:Dictionary=game.s
 var secs:=int(g.step)/20
 var clock:="%d 分 %d 秒"%[secs/60,secs%60]
 var waves:=int(g.waveLimit)
 var tail:="用时 %s，击杀 %d 只僵尸。"%[clock,int(g.kills)]
 if g.heavy:return ("尸群已被全部歼灭。" if g.status==1 else "守军全部阵亡。")+tail
 if not g.company.wave:return ("你摧毁了所有对手的指挥中心。" if g.status==1 else "你的指挥中心被摧毁。")+"用时 %s，击杀 %d 名敌人。"%[clock,
  int(g.kills)]
 if g.endless:
  var kills:Array=g.chapter.kills
  return "无尽试炼 · %s · 第 %d 波 · %s · 击杀尸王 %d 次、天父 %d 次"%["主巢已毁" if g.status==1 else "孤城陷落",g.wave,clock,kills[0],
   kills[1]]
 if g.status==1 and g.get("chapter",{}).get("rewound",false):return "永夜破晓 · 五灾齐世已平息。"+tail
 if g.status==1:return "你击败了尸王，撑过了全部 %d 波尸潮。"%waves+tail
 return "指挥中心被摧毁。你撑到了第 %d / %d 波，"%[int(g.wave),waves]+tail

# The result page: the verdict, the run's figures, and the lords' table when several took part.
func scorecard()->void:
 judge()
 var g:Dictionary=game.s
 var run:Dictionary=g.company.run
 var win:bool=g.status==1
 var rows:Array=g.company.scores if g.company.multiple else []
 var leaks:=[]
 for i in run.leaks.size():
  if run.leaks[i]>0:
   var tag:="开局" if i==0 else "第 %d 波"%i
   if g.endless and i==game.catalog.legacy.score.last:tag+="起"
   leaks.append("%s %d"%[tag,int(run.leaks[i])])
 var facts:=[["击杀",joined(CAUSES,run.kills)],["英雄伤害","造成 %s · 承受 %s"%[compact(run.dealt),compact(run.taken)]],
  ["金币","获得 %s · 花费 %s"%[compact(run.gold[0]),compact(run.gold[1])]],["木材","获得 %s · 花费 %s"%[compact(run.wood[0]),
   compact(run.wood[1])]],
  ["建筑","建成 %d · 损失 %d"%[int(run.built),int(run.lost)]],["装备掉落",joined(QUALITIES,run.items)],["人口峰值",
   str(int(run.crowd))],
  ["漏怪"," · ".join(leaks) if not leaks.is_empty() else "无"]]
 var w:=800. if not rows.is_empty() else 566.7
 var lords:=0. if rows.is_empty() else 48.+30.*rows.size()
 var high:=505.+lords
 var payout:bool=not account.is_empty() and (account.result!=null or ledger_failure)
 var x:=800.-(w+(454. if payout else 0.))*.5
 var y:=450.-high*.5
 if payout:legacy_result(x+w+16.,y,high)
 frame(Rect2(x,y,w,high))
 x+=33.3
 w-=66.7
 score_heading(x,y,w,win)
 y+=184
 for row in facts:
  tx(row[0],x+2,y+11,12,DIM)
  tx(fit(row[1],w-96,13),x+94,y+11,13,INK)
  draw_rect(Rect2(x,y+22,w,1),Color(GOLD,.13))
  y+=23.
 if not rows.is_empty():
  lord_table(x,y+8,w,rows)
  y+=lords
 go("retry","再来一局",Rect2(x,y+16,w,52),true,26)
 var half:=(w-8.)*.5
 pick("exit","返回主菜单",Rect2(x,y+78,half,38),false,[],true,14)
 pick("record","保存回放",Rect2(x+half+8,y+78,half,38),false,[],true,14)

func score_heading(x:float,y:float,w:float,win:bool)->void:
 var ink:=LIGHT if win else DIM
 var hx:=x
 for c in "胜利" if win else "失败":
  tx(c,hx,y+52,43,ink,title)
  hx+=48.5
 tx("孤城屹立" if win else "孤城陷落",hx+6,y+62,14,DIM)
 draw_rect(Rect2(x,y+88,w,1),TRIM_DIM)
 tx(fit(result_words(),w,13),x,y+110,13,INK)
 tx(grade_of(verdict[0]),x,y+152,37,WARM,title)
 var gx:=x+width_of(grade_of(verdict[0]),37,title)+12
 tx("评分 %d"%verdict[0],gx,y+158,14,INK)
 if verdict[1]:
  capsule(Rect2(gx+70,y+148,58,20))
  tx("新纪录",gx+99,y+158,11,LIGHT,body,true)

func lord_table(x:float,y:float,w:float,rows:Array)->void:
 var names:=["城主","战况","击杀","阵亡","损失建筑","存活时间"]
 for j in 6:tx(names[j],x+w*(j+.5)/6.,y+12,12,GOLD,title,true)
 y+=26.
 for a in rows:
  var f:Dictionary=game.s.company.flags[a.id]
  if a.id==game.s.seat:across(Rect2(x,y,w,28),Color(.91,.66,.353,.2),Color(.91,.66,.353,.03))
  jewel(x+10,y+14,5,game.hud.livery(a.id))
  tx(game.hud.city_name(a.id),x+w/12.,y+14,13,TITLE,title,true)
  var words:="失守" if a.dead else "胜利" if a.won else "坚守" if f.city else "—"
  tx(words,x+w*1.5/6.,y+14,13,EMBER if a.dead else UP if a.won else DIM,body,true)
  var values:=["%d"%a.kills,"%d"%a.deaths,"%d"%a.ruins,game.hud.clock_text(a.time)]
  for j in 4:tx(values[j],x+w*(j+2.5)/6.,y+14,13,INK,numbers,true)
  y+=30.

func result_act(id:String)->bool:
 if id in ["load","retry"]:opened_at=0
 if id=="load":loading_as="load"
 if id!="record":return false
 if not game.threaded:return true
 var place:String=game.slot.get_base_dir() if game.qa else ProjectSettings.globalize_path("user://replays")
 DirAccess.make_dir_recursive_absolute(place)
 var path:=place.path_join("bastion-"+Time.get_datetime_string_from_system().replace(":","")+".replay")
 var ticket:int=game.sim.write_replay(path)
 if ticket:game.pending_orders[ticket]={"op":"replay","success":func():say("回放已保存到 "+path)}
 else:say("回放无法保存")
 return true
