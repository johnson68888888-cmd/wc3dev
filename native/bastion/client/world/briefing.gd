# The map briefing and progress during loading.
extends "res://world/chooser.gd"
@onready var TIPS:=[["unit:firebearer",tr("火炬手 · 范围清群"),tr("火炬手投掷的燃烧陶罐能点燃成片尸群，但切忌在木屋与密林紧贴处引燃大火。")],
 ["site:tower",tr("驻防与高地优势"),tr("箭塔与指挥中心可进驻士兵安全输出；将远程部队部署在高地坡顶可获得额外射程与伤害。")],
 ["site:altar",tr("白昼清野 · 英雄成长"),tr("每波夜幕退去后，派遣英雄与小队清剿野外营地，既能获取金币经验，也能爆出高品质装备。")],
 ["unit:guardsman",tr("盾卫驻守 · 兵种协同"),tr("重甲卫士手持盾剑抵挡前排撕咬，配合后排游侠、狙击手与火盆视野，可在黑夜尸潮中稳如磐石。")],
 ["unit:plague-king",tr("终局之战 · 尸王"),tr("最后一波由尸王带队，它身边的尸群也会全部压上。留好英雄技能和城内驻军再迎战。")]]
@onready var DRILLS:={"arena":[tr("中央练习场"),tr("单人演练 · 没有迷雾")],"mass":[tr("万军演练"),tr("一万僵尸 · 四千守军")],
 "five":[tr("五灾同击"),tr("五大灾厄同时发动大招")],
 "invasion":[tr("五灾实战"),tr("五大灾厄自主交战")]}
var tip_index:=0
var activity:=0.

func wrapped(text:String,limit:float,n:int)->Array:
 return explain("",text,limit*13./n).slice(1)

func loading_page()->void:
 seat(0,0)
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
 tx(tr("本图特色") if not story.is_empty() else tip_row[1],160,y+high*.5-10.5*lines.size(),15,TITLE,title)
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
 if Words.english:
  tx(words[0],ex,y,13,GOLD,title)
  ex+=width_of(words[0],13,title)
 else:
  for c in words[0]:
   tx(c,ex,y,13,GOLD,title)
   ex+=19.5
 draw_rect(Rect2(ex+4,y,53,1),Color(GOLD,.5))
 if campaign or loading_as=="load":brief(campaign)
 loading_progress(now-opened_at)

func loading_progress(elapsed:int)->void:
 # Keep the stage marker steady while the light travels over the unfinished part.
 activity=.5-.5*cos(elapsed*TAU/2200.)
 var stage:=tr("载入战场资源…") if not game.world else tr("布置地图与守军…")
 tx(stage,90,tall-78,13,DIM)
 var part:=.12 if not game.world else .62 if game.threaded else .4
 rtx("%d%%"%roundi(part*100),wide-80,tall-80,23,INK,numbers)
 var bar_box:=Rect2(90,tall-60,wide-170,13.3)
 draw_rect(bar_box,Color(.031,.027,.024,.9))
 rim(bar_box.grow(1.),Color.BLACK)
 rim(bar_box,Color(GOLD,.7))
 var fill:=bar_box.grow(-2.5)
 var done:=fill.size.x*part
 across(Rect2(fill.position,Vector2(done,fill.size.y)),Color("#96180a"),WARM)
 fill.position.x+=done
 fill.size.x-=done
 var span:=fill.size.x*.24
 var mid:=fill.position+Vector2(span*.5+(fill.size.x-span)*activity,0.)
 var half:=Vector2(span*.5,fill.size.y)
 across(Rect2(mid-Vector2(half.x,0),half),Color(WARM,0.),LIGHT)
 across(Rect2(mid,half),LIGHT,Color(WARM,0.))

# Eyebrow, title and the line under it.
func heading_words()->Array:
 if loading_as=="review":return [tr("载入回放"),tr(game.review_info.name),fit(game.review_file.get_file(),760.,16)]
 if loading_as=="load":return [tr("载入存档"),tr("尸潮孤城"),tr("重返孤城防线")]
 if loading_as.begins_with("drill"):
  var k:=int(loading_as.trim_prefix("drill"))
  return [tr("载入演练"),game.unit_names[k],tr("英雄演练 · {0}").format([FOES[opponent]])]
 if DRILLS.has(loading_as):return [tr("载入演练")]+DRILLS[loading_as]
 var d:Dictionary=sheet_maps[region]
 var i:=SIZES.find(int(d.n))
 return [tr("载入地图"),land_title(),tr("{0} {1}×{2} 米 · {3} · 水域{4}").format([SCALE_WORDS[i],int(d.n),
  int(d.n),RELIEF_WORDS[RELIEF_KEYS.find(d.map.relief)],WATER_WORDS[WATER_KEYS.find(d.map.water)]])]

# A land of the player's own is named after its shape.
func land_title()->String:
 if front>=0:return sheet_maps[front].name
 var l:=own_land
 if l.biome=="snow":return {"citadel":tr("霜脊孤城"),"ridge":tr("凛冬长峡"),"highland":tr("冰冠断崖")}.get(l.relief,
  {"sea":tr("霜岸孤堡"),
  "lakes":tr("冻湖哨所")}.get(l.water,tr("凛冬霜原")))
 var sea:bool=l.water=="sea"
 if l.relief=="citadel":return tr("高台孤城")
 if l.relief=="ridge":return tr("绝壁海峡") if sea else tr("铁血峡谷")
 if l.relief=="highland":return tr("绝壁海砦") if sea else tr("断崖要塞")
 if sea:return tr("海角孤城")
 if l.water=="lakes":return tr("镜湖防线")
 return tr("幽林孤城") if l.trees in ["lush","dense"] else tr("荒原孤垒")

func brief(campaign:bool)->void:
 var x:=wide-80.-433.3
 var box:=Rect2(x,71.7,433.3,690. if campaign else 200.)
 frame(box)
 x+=28.3
 tx(tr("战前简报"),x,112,27,TITLE,title)
 if not campaign:
  emblem(Vector2(box.get_center().x,180),36.)
  tx(tr("重返孤城防线"),box.get_center().x,236,14,DIM,body,true)
  return
 var d:Dictionary=sheet_maps[region]
 rtx(tr("种子 #{0}").format([int(d.map.seed)]),box.end.x-28,116,12,FAINT,body)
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
 tx(tr("北"),dial.x,dial.y,12,INK,title,true)
 briefing_facts(x,d)

func briefing_facts(x:float,d:Dictionary)->void:
 var changed:=changed_rules()
 var facts:=[[tr("难度"),game.levels[game.level].name+" ×"+measure(game.levels[game.level].v),true],
  [tr("尸潮"),tr("无尽试炼 · 摧毁主巢") if with_horde and law("endless") else tr("{0} 波 · 约 {1} 分钟").format([
   int(law("waves")),int(minutes())]) if with_horde
   else tr("没有"),true],
  [tr("首波"),tr("{0} 分钟后").format([measure(snappedf(law("firstWave")/60.,.1))]) if with_horde else "—",false],[tr("开局"),
   tr("{0} 游侠 · {1} 金").format([int(law("startRangers")),int(law("startGold"))]),false],
  [tr("环境"),"%s · %s"%[tr("雪原") if d.map.biome=="snow" else tr("温带"),FORECAST[sky]],false],[tr("规则"),
   tr("自定义 {0} 项").format([int(changed)]) if changed
   else tr("标准"),false]]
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
 tx(tr("本图尸群"),x,y+44,12,FAINT)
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
