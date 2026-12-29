# The launcher's own pages: world rules, the archive with its achievements, and the field guide.
extends "res://ui/rules.gd"
@onready var BOOKS:=[["gear",tr("装备"),tr("装备图鉴"),tr("英雄带过的传奇、套装和特殊装备")],["siege",tr("攻城"),tr("攻城图鉴"),
 tr("城墙、炮塔和奥术塔")],["machines",tr("机械"),tr("机械图鉴"),
 tr("苍穹机械神庭的防御塔")],["power",tr("电力"),tr("电力图鉴"),tr("给机械供电的设施")],["dead",tr("尸潮"),tr("尸潮图鉴"),tr("混在尸潮里的特殊敌人和首领")],
  ["mutations",tr("变异"),tr("变异图鉴"),
 tr("查看尸潮变异图鉴")],["lords",tr("灾厄"),tr("灾厄图鉴"),tr("查看五大灾厄的来历")]]
@onready var TALE:=[tr("很久以前，哀恸天父有五个孩子，后来成了五场灾厄。苍翼龙皇把他们一一镇压，从此坐镇神庭，他自己就是那道锁。天父从此只剩哀恸，他掌管时间，却救不回他们。"),
 tr("杀死龙皇，锁就断了。不去碰龙皇，天父也会在临死时用尽最后的力气，把时间拨回封印落下之前。")]
# What the two that wake turn into, by the place of their form.
@onready var WOKEN:={5:tr("他换上燃烧的巨剑：万剑葬把剑群砸进人堆，瞬狱和七影断空连着穿过敌群。看见剑群升空就散开。"),
 6:tr("她展开血翼：夜翼狂潮一路吸血，永夜圆舞会停住圈里的时间。时间停住前走出圈子就安全，这一招打不断。")}
@onready var TALES:=[tr("破城：直取城墙和塔群最密的一侧。别把部队挤在墙根，躲开掌印落点。"),
 tr("切后排：专挑远程、法师和炮塔阵地。受伤过半会觉醒为蚀星之神，分散站位能少受损失。"),
 tr("耗人海：扑向兵力最厚的一路并吸血。受伤过半会觉醒为血翼真祖，集中火力压住她的回血。"),
 tr("偷家：钻地绕过正面，打矿场、伐木场和薄弱入口。后方留一支守军。"),tr("凿阵：直冲重甲前排和机械防线。看见直线预警就让开。")]
var page_open:=""
var book:="gear"
func nav_badge(id:String)->String:
 if game.catalog.is_empty() or id not in ["page_archive","page_legacy"]:return ""
 read_records()
 if id=="page_legacy":return str(int(records.get("shards",0)))
 var total:int=game.catalog.stores.legends.size()+game.catalog.stores.artifacts.size(
  )+1+game.catalog.legacy.achievements.size()
 for row in game.catalog.stores.sets:total+=row.pieces.size()
 return "%d/%d"%[records.codex.size()+records.ach.size(),total]

# The summary and the launch button under every page come with the map screen.
func page_foot()->void:pass

# ---- The shell of a page.
func launcher_page()->void:
 seat(0,0)
 backdrop()
 page()
 read_records()
 column("page_"+page_open)
 frame(Rect2(359,34,1198,832))
 match page_open:
  "reels":
   reels_page()
   return
  "rules":rules_page()
  "archive":archive_page()
  "legacy":treasury()
  _:guide_page()
 page_foot()

# ---- Archive.
func archive_page()->void:
 sheet_title(tr("档案图鉴"),tr("图鉴与成就"))
 for i in BOOKS.size():
  if BOOKS[i][0]!=book:continue
  tx(BOOKS[i][2],389,114,15,TITLE,title)
 for i in BOOKS.size():option("book:"+BOOKS[i][0],BOOKS[i][1],Rect2(1059-61-67.4*(BOOKS.size()-1-i),101,61,26),
  book==BOOKS[i][0],true,[BOOKS[i][3]])
 draw_rect(Rect2(389,134,670,1),TRIM_DIM)
 match book:
  "siege":works_book(tr("守城"),["swall","gate","tower","frost","ballista","catapult"]+Build.GROUPS["arcane"])
  "machines":works_book(tr("机械防线"),Build.GROUPS["machines"])
  "power":works_book(tr("电网"),Build.GROUPS["power"])
  "dead":dead_book()
  "mutations":mutation_book()
  "lords":lords_book()
  _:gear_book()
 deeds()

func deeds()->void:
 var milestones:Array=game.catalog.legacy.achievements
 tx(tr("战局成就"),1096,114,15,TITLE,title)
 rtx("%d/%d"%[milestones.filter(func(d):return records.ach.has(d.id)).size(),milestones.size()],1527,114,12,INK,numbers)
 draw_rect(Rect2(1096,134,431,1),TRIM_DIM)
 for i in milestones.size():
  var y:=135.+66.*i
  var lit:bool=records.ach.has(milestones[i].id)
  if lit:draw_polyline(PackedVector2Array([Vector2(1098,y+32),Vector2(1102.5,y+37),Vector2(1110,y+26)]),LIGHT,2.,true)
  else:draw_arc(Vector2(1104,y+32),5.5,0.,TAU,32,DIM,1.,true)
  tx(milestones[i].name,1124,y+22,13,LIGHT if lit else DIM,title)
  tx(milestones[i].desc,1124,y+42,12,DIM)
  draw_rect(Rect2(1096,y+65,431,1),ROW_LINE)

func gear_book()->void:
 var d:Dictionary=game.catalog.stores
 # Descriptions of the gear pages belong to the battle's panels, which read the rules through this.
 game.hud.rules=game.catalog
 var all:=[]
 for i in d.legends.size():all.append(["leg:"+str(d.legends[i].key),d.legends[i].name,
  lines_of(game.hud.legend_text(i))])
 var y:=shelf_page("legend",tr("传奇"),all,159)
 all=[]
 for k in d.sets.size():
  for i in d.sets[k].pieces.size():
   var help:=[d.sets[k].name]
   for j in 2:help.append(tr("{0} 件    {1}").format([int(2+j),game.hud.set_text(k)[j]]))
   all.append(["set:%s:%d"%[d.sets[k].key,i],d.sets[k].pieces[i].name,help])
 y=shelf_page("set",tr("套装"),all,y)
 all=[["blade",d.growth.name,[tr("每 {0} 次击杀攻击 +1，最多 +{1}").format([int(d.growth.per),int(d.growth.cap)])]]]
 for i in d.artifacts.size():all.append([d.artifacts[i].codexId,d.artifacts[i].name,game.hud.artifact_lines(i)])
 shelf_page("special",tr("特殊"),all,y)

func shelf_page(key:String,s:String,all:Array,y:float)->float:
 tx(s,389,y,13,TITLE,title)
 var paid:bool=records.paid.has(key)
 var hint:=tr("已领取 {0} 碎片") if paid else tr("集齐本页可得 {0} 碎片")
 rtx(hint.format([int(game.catalog.legacy.codex.reward)]),1059,y,11,LIGHT if paid else DIM)
 tx("%d/%d"%[all.filter(func(a):return records.codex.has(a[0])).size(),all.size()],389+width_of(s,13,title)+9,y,11, \
  DIM,numbers)
 for i in all.size():
  var box:=Rect2(389+112.6*(i%6),y+16+43.4*floori(i/6.),107,38)
  var lit:bool=records.codex.has(all[i][0])
  note("tip:codex",box,[all[i][1]]+all[i][2] if lit else [tr("？？？"),tr("英雄带过一件后点亮")])
  draw_rect(box,WELL)
  rim(box,Color(GOLD,.6 if lit else .2))
  var item:String=all[i][1] if Words.english else fit(all[i][1],97.,12)
  caption(item if lit else tr("？"),box,12,LIGHT if lit else FAINT)
 return y+16+43.4*ceili(all.size()/6.)+22

# Cards in two columns, each a picture, a name and what it does. Rows are as high as their longer card.
func cards(s:String,list:Array,y:float)->float:
 tx(s,389,y,13,TITLE,title)
 y+=17
 for i in range(0,list.size(),2):
  var h:=62.
  var pair:=list.slice(i,i+2)
  for c in pair:
   c[4]=fold(c[3],254.) if Words.english else game.hud.split_words(c[3],302.)
   if Words.english and c[5]!="":c[4].push_front(c[5])
   h=maxf(h,38.+16.*c[4].size())
  for j in pair.size():
   var c:Array=pair[j]
   var box:=Rect2(389+338.4*j,y,331.6,h)
   draw_rect(box,WELL)
   rim(box,Color(GOLD,.25))
   var image:=Rect2(box.position+Vector2(9,8.5),Vector2(45,45))
   if c[0] is String:
    icon(c[0],image)
    rim(image,TRIM_DIM)
   else:portrait(c[0],c[1],image)
   var heading:String=c[2]
   if Words.english:
    note("block",box,[heading,c[3]])
    heading=fit(heading.split(" · ")[-1],254.,13,title)
   tx(heading,box.position.x+66,y+17,13,TITLE,title)
   if not Words.english and c[5]!="":rtx(c[5],box.end.x-10,y+17,10,FAINT)
   for k in c[4].size():tx(c[4][k],box.position.x+66,y+37+16*k,11)
  y+=h+6.7
 return y+17

func works_book(head:String,keys:Array)->void:
 var c:Dictionary=game.catalog
 var walls_of:=[]
 for key in keys:
  var k:=Ids.site(key)
  var d:Dictionary=c.buildings[k]
  var words:String=d.note if d.note!="" else d.help
  if not words.ends_with(tr("。")):words+=tr("。")
  if d.damage>0:words=tr("{0}攻击 {1}，射程 {2}，每 {3} 秒一次。").format([
   words,roundi(d.damage),measure(d.range),measure(d.rate)])
  walls_of.append([true,k,d.name,words,[],""])
 cards(head,walls_of,159)

func dead_book()->void:
 var c:Dictionary=game.catalog
 var elite:Dictionary=c.climate.elites
 var spit:Dictionary=c.climate.spit
 var crowd:Dictionary=c.legion.crowd
 var foe:=func(key:String,since:String,words:String)->Array:
  var k:int=Ids.unit(key)
  return [false,k,c.units[k].name,words,[],since]
 cards(tr("破城的尸潮"),[
  foe.call("spitter",tr("第 {0} 波起").format([int(spit.from)]),tr("{0} 米外吐腐液，专打士兵，伤不到建筑。让箭塔和狙击手先点掉。").format([
   measure(c.units[Ids.unit("spitter")].range)])),
  foe.call("bloat",tr("第 {0} 波起").format([int(crowd.bloat.from)]),tr("死时炸开，毒伤 {0} 米内的士兵。用弓箭远远射死它。").format([
   measure(crowd.bloat.r)])),
  foe.call("ram",tr("第 {0} 波起").format([int(crowd.ram.from)]),tr("扛着巨木，砸木质建筑的伤害是 {0} 倍。外圈换成石墙。").format([
   roundi(crowd.ram.times)])),
  foe.call("breaker",tr("普通难度起，第 {0} 波起").format([int(crowd.breaker.from)]),
   tr("撞上第一座建筑就自爆，伤害 {0}。走得慢，在它靠近城墙前打倒它。").format([roundi(crowd.breaker.site)])),
  foe.call("witch",tr("困难难度起，第 {0} 波起").format([int(crowd.witch.from)]),
   tr("自己不动手，每 {0} 秒复活身边至多 {1} 具尸体。优先点掉它。").format([roundi(crowd.witch.every),int(crowd.witch.count)])),
  foe.call("elite",tr("第 {0} 波起").format([int(elite.from)]),tr("夜里混在尸潮中，数量随波次和难度增加。跑得快，别让它绕到后排。")),
  foe.call("champion",tr("每 {0} 波一头").format([int(elite.champEvery)]),tr("血厚攻高，一路砸墙。集中火力，用石墙拖住它。")),
  foe.call("plague-king",tr("末波总攻"),tr("地狱难度下，第 {0} 波由尸王带队，第 {1} 波由哀恸天父带队。").format([
   int(c.unsealed.hell.kingWave),int(c.unsealed.hell.waves)]))],159)

func mutation_book()->void:
 var chart:Dictionary=game.catalog.colony.mutations
 tx(tr("只在完整尸潮势力出现。噩梦最多 {0} 项，地狱最多 {1} 项。").format([int(chart.limit[0]),int(chart.limit[1])]),389,160,12,DIM)
 var list:=[]
 for d in chart.rows:
  list.append([d.icon,0,d.name,d.tip,[],tr("{0} 腐肉 · {1} 秒").format([int(d.essence),int(d.time)])])
 cards(tr("尸潮用腐肉研究变异"),list,194)

func lords_book()->void:
 var y:=157.
 for part in TALE:
  for words in game.hud.split_words(part,720.):
   tx(words,389,y,12,DIM)
   y+=20
 var list:=[]
 for i in Ids.lords.size():
  var form:Dictionary=game.catalog.war.forms[i]
  list.append([false,Ids.lords[i],game.catalog.units[Ids.lords[i]].name,TALES[i],[],form.clips[3].name])
 y=cards(tr("五大灾厄"),list,y+12)
 var woken:=[]
 for i in WOKEN:
  var form:Dictionary=game.catalog.war.forms[i]
  var k:int=Ids.lord_kind(i)
  woken.append([false,k,game.catalog.units[k].name,WOKEN[i],[],form.clips[3].name])
 cards(tr("觉醒之后"),woken,y)

# ---- Guide.
func guide_page()->void:
 sheet_title(tr("战备指南"),tr("玩法与按键"))
 var hero:=key_text("hero")
 var tiles:=[
  [true,Ids.site("tower"),tr("领土扩充与原地重建"),tr("箭塔、兵营与火盆向外延伸建造领土，建筑倒塌后可以原地重建。"),
   tr("指挥中心提供基础领土，箭塔、兵营和火盆等都会向外扩充；建筑倒塌后立即腾空，可原地重建")],
  [true,Ids.site("house"),tr("建筑驻军与防线协同"),tr("选中士兵右键指挥中心或箭塔进驻，在建筑里射击并受到保护。"),tr("选中建筑可以逐个撤出，也可以一键撤出全员")],
  [false,Ids.unit("ranger"),tr("英雄技能与 12 格背包"),tr("{0} 选中英雄施放技能；上 6 格提供属性，下 6 格是背包，多出的装备可以锻造、出售或分解。").format([hero]),
   tr("{0} 打开装备与背包；左键穿脱，右键锻造，Shift 加左键移动").format([key_text("inventory")])],
  [false,Ids.unit("walker-a"),tr("昼夜尸潮与野怪清野"),tr("每波入夜来袭，最后一波尸王带队总攻。清剿野怪营地可以得到装备和经验。"),
   tr("夜里僵尸更快更强，我方视野缩小；击杀营地首领会掉落装备")]]
 for i in tiles.size():
  var x:=389.+588.*(i%2)
  var y:=102.+101.*floori(i/2.)
  var box:=Rect2(x,y,81,81)
  var hot:=Rect2(x,y,550,81).has_point(pointer)
  portrait(tiles[i][0],tiles[i][1],box)
  var words:Array=game.hud.split_words(tiles[i][3],490.)
  tx(tiles[i][2],x+97,y+38-9*words.size(),15,TITLE,title)
  for j in words.size():tx(words[j],x+97,y+64-9*words.size()+19*j,12,INK if hot else DIM)
  note("tip:guide",Rect2(x,y,550,81),[tiles[i][2]]+lines_of(tiles[i][4]))
 var k:=key_text
 var skills:=[k.call("hero")]
 for i in 5:skills.append(k.call("skill%d"%i))
 key_card(tr("镜头控制"),389,319,[[[pan_keys(),
  tr("屏边")],tr("平移视角"),
  tr("方向键或鼠标贴近窗口边缘移动镜头")],
  [[tr("滚轮"),k.call("turnLeft")+"/"+k.call("turnRight")],tr("缩放 · 旋转视角")],[[k.call("home"),k.call("focus")],
   tr("回基地 · 聚焦选中")]])
 key_card(tr("快速建造"),977,319,[[[tr("1–0")],tr("未选中编队时直接选取建筑"),tr("打开建造菜单后，数字键对应当前页的格子")],
  [[k.call("tab0"),tr("拖动")],tr("建造栏 · 连续成排铺设")],[["repair","upgrade","remove"].map(k),tr("修理 / 升级 / 拆除")]])
 key_card(tr("单位与英雄"),389,471,[[skills,tr("选英雄 · 施放技能"),tr("Shift 加技能键开关自动施放")],
  [[k.call("all"),k.call("idle")],tr("全军 / 闲置")],[[tr("1–9")],tr("选中编队"),tr("Ctrl 加数字建立编队，双击跳转")]])
 key_card(tr("战局与存档"),977,471,[[["pause","faster","slower"].map(k),tr("暂停 · 加速 / 减速")],[[k.call("skip"),k.call("bare")],
  tr("提前来袭 · 隐藏界面")],
  [["save","load"].map(k),tr("快速存档 / 读档")]])
 var link:=tr("修改按键 →")
 var spot:=Rect2(1527-width_of(link,12)-6,620,width_of(link,12)+12,26)
 note("edit_keys",spot)
 rtx(link,1527,633,12,LIGHT if spot.has_point(pointer) else DIM)

func key_card(s:String,x:float,y:float,list:Array)->void:
 tx(s,x,y,15,TITLE,title)
 draw_rect(Rect2(x,y+18,550,1),TRIM_DIM)
 for i in list.size():
  var box:=Rect2(x,y+20+34*i,550,34)
  if list[i].size()>2:
   if box.has_point(pointer):draw_rect(box,HOVER)
   note("tip:guide",box,[list[i][1]]+lines_of(list[i][2]))
  caps(list[i][0],x,box.get_center().y)
  tx(list[i][1],x+195,box.get_center().y,12)
  draw_rect(Rect2(x,box.end.y-1,550,1),ROW_LINE)

func menu_act(id:String)->bool:
 if id=="edit_keys":
  settings_tab="keys"
  open_page("settings")
 elif id.begins_with("book:"):book=id.substr(5)
 elif id=="rules_reset":set_rules("core:standard",{})
 elif id.begins_with("preset:"):set_rules(id.substr(7),{})
 elif id.begins_with("rule:"):
  var part:=id.split(":")
  var v:Variant=RULE_ROWS[part[1]][2][int(part[2])]
  var next:Dictionary=Prefs.rules.options.duplicate()
  next.erase(part[1])
  if not rule_matches(base_rules(Prefs.rules.preset)[part[1]],v):next[part[1]]=v
  set_rules(Prefs.rules.preset,next)
 else:return super.menu_act(id)
 return true
