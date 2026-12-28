# The launcher's own pages: world rules, the archive with its achievements, and the field guide.
extends "res://ui/pause.gd"
const Build=preload("res://console/build.gd")
const RULE_ROWS={
 "waves":["总波次数","设置本局总尸潮波数，最后一波触发全图总攻与尸王降临",[5.,7.,9.,12.,15.],["5 波","7 波","9 波","12 波","15 波"]],
 "firstWave":["开局备战","第一波尸潮到来前的准备时间",[90.,120.,180.,240.,300.],["1.5 分","2 分","3 分","4 分","5 分"]],
 "incomeMul":["产出倍率","民居税收、指挥中心与伐木场的每轮产出倍率",[.75,1.,1.5,2.,3.],["0.75×","1×","1.5×","2×","3×"]],
 "zombieHp":["僵尸血量","全体僵尸与尸王的生命值倍率（叠加在难度之上）",[.5,.75,1.,1.5,2.],["0.5×","0.75×","1×","1.5×","2×"]],
 "lootRate":["装备掉率","野怪营地、精英与尸潮掉落装备的概率与额外件数倍率",[1.,1.5,2.,3.],["1×","1.5×","2×","3×"]]}
const RULE_WORDS={"core:standard":"魔兽快节奏 · 9 波 · 2 分备战 · 无限木材","core:builder":"5 分备战 · 2× 领土 · 禁火蔓延 · 6 兵开局",
 "core:arcade":"全图建造 · 8 兵 · 2× 经验/掉率 · 无限木材","core:hardcore":"12 波高压 · 2 兵开局 · 有限林地 · 标准火势"}
const FIRES={"off":"关闭","low":"减缓","normal":"标准"}
const DEEDS=[["first","黎明","赢得一局"],["nightmare","噩梦终结者","在噩梦难度赢得一局"],["slayer","千尸斩","一局击杀 1000 只僵尸"],
 ["intact","固若金汤","赢得一局且不损失任何建筑"],["legend","传奇初现","一局中获得一件传奇装备"]]
const BOOKS=[["gear","装备","装备图鉴","英雄带过的传奇、套装和特殊装备"],["siege","攻城","攻城图鉴","城墙、炮塔和奥术塔"],["machines","机械","机械图鉴","苍穹机械神庭的防御塔"],["power","电力","电力图鉴","给机械供电的设施"],["dead","尸潮","尸潮图鉴","混在尸潮里的特殊敌人和首领"],["lords","灾厄","灾厄图鉴","查看五大灾厄的来历"]]
const TALE=["很久以前，哀恸天父有五个孩子，后来成了五场灾厄。苍翼龙皇把他们一一镇压，从此坐镇神庭，他自己就是那道锁。天父从此只剩哀恸，他掌管时间，却救不回他们。",
 "杀死龙皇，锁就断了。不去碰龙皇，天父也会在临死时用尽最后的力气，把时间拨回封印落下之前。"]
# What the two that wake turn into, by the place of their form.
const WOKEN={5:"他换上燃烧的巨剑：万剑葬把剑群砸进人堆，瞬狱和七影断空连着穿过敌群。看见剑群升空就散开。",
 6:"她展开血翼：夜翼狂潮一路吸血，永夜圆舞会停住圈里的时间。时间停住前走出圈子就安全，这一招打不断。"}
const TALES=["破城：直取城墙和塔群最密的一侧。别把部队挤在墙根，躲开掌印落点。",
 "切后排：专挑远程、法师和炮塔阵地。受伤过半会觉醒为蚀星之神，分散站位能少受损失。",
 "耗人海：扑向兵力最厚的一路并吸血。受伤过半会觉醒为血翼真祖，集中火力压住她的回血。",
 "偷家：钻地绕过正面，打矿场、伐木场和薄弱入口。后方留一支守军。","凿阵：直冲重甲前排和机械防线。看见直线预警就让开。"]
var page_open:=""
var book:="gear"
var records:={"codex":[],"ach":[]}
var records_read:=false

# ---- What the player has carried and achieved, over all campaigns.
func records_path()->String:
 return game.slot.get_base_dir().path_join("qa-records.json") if game.qa else "user://records.json"

func read_records()->void:
 if records_read:return
 records_read=true
 if FileAccess.file_exists(records_path()):take_records(JSON.parse_string(FileAccess.get_file_as_string(records_path())))

func take_records(x)->bool:
 if not x is Dictionary:return false
 for k in ["codex","ach"]:
  if x.get(k) is Array:records[k]=x[k].filter(func(v):return v is String)
 return true

func adopt_records(x)->void:
 records_read=true
 if take_records(x):store_records()

func store_records()->void:
 var out:=FileAccess.open(records_path(),FileAccess.WRITE)
 if out:out.store_string(JSON.stringify(records))

func campaign(latest:Dictionary)->bool:
 return not latest.trial and not latest.heavy and latest.war.mode==0

func gear_id(g:Dictionary)->String:
 if g.leg!=null:return "leg:"+str(game.catalog.stores.legends[g.leg].key)
 if g.set!=null:return "set:%s:%d"%[game.catalog.stores.sets[g.set[0]].key,g.set[1]]
 return "blade" if g.grow!=null else ""

func reach(id:String)->void:
 if records.ach.has(id):return
 records.ach.append(id)
 store_records()
 for row in DEEDS:if row[0]==id:say("成就达成：%s"%row[1])

func collect(latest:Dictionary)->void:
 if not campaign(latest):return
 read_records()
 var before:int=records.codex.size()
 for g in latest.items.slots:
  if g==null:continue
  var id:=gear_id(g)
  if id!="" and not records.codex.has(id):records.codex.append(id)
  if g.q>=4:reach("legend")
 if records.codex.size()!=before:store_records()

func honour(s:Dictionary)->void:
 if not campaign(s):return
 read_records()
 if s.kills>=1000:reach("slayer")
 if s.status!=1:return
 if s.company.scores[s.seat].ruins==0:reach("intact")
 if s.difficulty>=game.levels[3].v-.001:reach("nightmare")
 reach("first")

func nav_badge(id:String)->String:
 if id!="page_archive" or game.catalog.is_empty():return ""
 read_records()
 var total:int=game.catalog.stores.legends.size()+1+DEEDS.size()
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
  "rules":rules_page()
  "archive":archive_page()
  _:guide_page()
 page_foot()

# ---- World rules.
func base_rules(key:String)->Dictionary:
 for row in game.catalog.presets:if row.key==key:return row
 return game.catalog.presets[0]

func rule_value(k:String):
 return Prefs.rules.options.get(k,base_rules(Prefs.rules.preset)[k])

func custom_rules()->int:
 var plain:=base_rules("core:standard")
 var n:=0
 for k in plain:
  if k not in ["key","name"] and Prefs.rules.options.get(k,base_rules(Prefs.rules.preset)[k])!=plain[k]:n+=1
 return n

func rules_page()->void:
 sheet_title("世界规则","波次、资源与战斗")
 var list:Array=game.catalog.presets.filter(func(p):return RULE_WORDS.has(p.key))
 list.sort_custom(func(a,b):return RULE_WORDS.keys().find(a.key)<RULE_WORDS.keys().find(b.key))
 var untouched:bool=Prefs.rules.options.is_empty()
 for i in list.size():
  var p:Dictionary=list[i]
  var box:=Rect2(389+257.7*i,104,251,68)
  var on:bool=untouched and p.key==Prefs.rules.preset
  var hot:=box.has_point(pointer)
  note("preset:"+p.key,box,[p.name]+lines_of(RULE_WORDS[p.key]))
  plate(box,hot,on)
  var words:Array=game.hud.split_words(RULE_WORDS[p.key],272.)
  tx(p.name,box.position.x+12,137-9*words.size(),14,LIGHT if on or hot else Color("#c4b8a2"),title)
  for j in words.size():tx(words[j],box.position.x+12,158-9*words.size()+17*j,11,DIM)
 var n:=custom_rules()
 plain_button("rules_reset","恢复默认 (%d)"%n if n else "已为默认",Rect2(1421,104,106,68),["恢复默认规则","重置 %d 项自定义规则"%n if n else "当前所有规则均为默认值"],n>0)
 rule_group("时长与波次",389,199,["waves","firstWave"])
 rule_group("资源与森林",389,199+122,["incomeMul"])
 rule_group("战斗与掉落",977,199,["zombieHp","lootRate"])
 # The other values come with the preset, so the page says what they are.
 var b:=base_rules(Prefs.rules.preset)
 section(389,437,1138,"预设自带","来自「%s」，改换上方预设会一起更换"%b.name)
 var facts:=[["波次间隔","%s 分"%measure(b.waveGap/60.)],["黑夜时长","%s×"%measure(b.nightLen)],["初始金币",str(int(b.startGold))],
  ["初始木材",str(int(b.startWood))],["单树含木","无限" if b.woodPerTree==0 else str(int(b.woodPerTree))],["领土扩充","全图" if b.terrMul==0 else "%s×"%measure(b.terrMul)],
  ["建造速度","%s×"%measure(b.buildSpeed)],["火势蔓延",FIRES.get(b.fireSpread,str(b.fireSpread))],["开局士兵","%d 兵"%int(b.startRangers)],["英雄经验","%s×"%measure(b.heroXpMul)]]
 for i in facts.size():
  var x:=399.+228.*(i%5)
  var y:=484.+34.*floori(i/5.)
  tx(facts[i][0],x,y,12,DIM)
  tx(facts[i][1],x+72,y,13)

func rule_group(s:String,x:float,y:float,ids:Array)->void:
 tx(s,x,y,15,TITLE,title)
 draw_rect(Rect2(x,y+19,550,1),TRIM_DIM)
 for i in ids.size():
  var k:String=ids[i]
  var spec:Array=RULE_ROWS[k]
  var mid:=y+46+37.6*i
  var plain=base_rules("core:standard")[k]
  var now=rule_value(k)
  var help:=lines_of(spec[1])
  for j in spec[2].size():if is_equal_approx(spec[2][j],plain):help.append("默认："+spec[3][j])
  row_name("rule",spec[0],x+10,mid,help,not is_equal_approx(now,plain))
  var w:float=(453.-6.7*(spec[2].size()-1))/spec[2].size()
  for j in spec[2].size():option("rule:%s:%d"%[k,j],spec[3][j],Rect2(x+97+j*(w+6.7),mid-14.5,w,29),is_equal_approx(now,spec[2][j]))

# ---- Archive.
func archive_page()->void:
 sheet_title("档案图鉴","图鉴与成就")
 for i in BOOKS.size():
  if BOOKS[i][0]!=book:continue
  tx(BOOKS[i][2],389,114,15,TITLE,title)
 for i in BOOKS.size():option("book:"+BOOKS[i][0],BOOKS[i][1],Rect2(1059-61-67.4*(BOOKS.size()-1-i),101,61,26),book==BOOKS[i][0],true,[BOOKS[i][3]])
 draw_rect(Rect2(389,134,670,1),TRIM_DIM)
 match book:
  "siege":works_book("守城",["swall","gate","tower","frost","ballista","catapult"]+Build.GROUPS["奥术"])
  "machines":works_book("机械防线",Build.GROUPS["机械"])
  "power":works_book("电网",Build.GROUPS["电力"])
  "dead":dead_book()
  "lords":lords_book()
  _:gear_book()
 deeds()

func deeds()->void:
 tx("战局成就",1096,114,15,TITLE,title)
 rtx("%d/%d"%[DEEDS.filter(func(d):return records.ach.has(d[0])).size(),DEEDS.size()],1527,114,12,INK,numbers)
 draw_rect(Rect2(1096,134,431,1),TRIM_DIM)
 for i in DEEDS.size():
  var y:=135.+66.*i
  var lit:bool=records.ach.has(DEEDS[i][0])
  if lit:draw_polyline(PackedVector2Array([Vector2(1098,y+32),Vector2(1102.5,y+37),Vector2(1110,y+26)]),LIGHT,2.,true)
  else:draw_arc(Vector2(1104,y+32),5.5,0.,TAU,32,DIM,1.,true)
  tx(DEEDS[i][1],1124,y+22,13,LIGHT if lit else DIM,title)
  tx(DEEDS[i][2],1124,y+42,12,DIM)
  draw_rect(Rect2(1096,y+65,431,1),ROW_LINE)

func gear_book()->void:
 var d:Dictionary=game.catalog.stores
 # Descriptions of the gear pages belong to the battle's panels, which read the rules through this.
 game.hud.rules=game.catalog
 var all:=[]
 for i in d.legends.size():all.append(["leg:"+str(d.legends[i].key),d.legends[i].name,lines_of(game.hud.legend_text(i))])
 var y:=shelf_page("传奇",all,159)
 all=[]
 for k in d.sets.size():
  for i in d.sets[k].pieces.size():
   var help:=[d.sets[k].name]
   for j in 2:help.append("%d 件    %s"%[2+j,game.hud.set_text(k)[j]])
   all.append(["set:%s:%d"%[d.sets[k].key,i],d.sets[k].pieces[i].name,help])
 y=shelf_page("套装",all,y)
 shelf_page("特殊",[["blade",d.growth.name,["每 %d 次击杀攻击 +1，最多 +%d"%[d.growth.per,d.growth.cap]]]],y)

func shelf_page(s:String,all:Array,y:float)->float:
 tx(s,389,y,13,TITLE,title)
 tx("%d/%d"%[all.filter(func(a):return records.codex.has(a[0])).size(),all.size()],389+width_of(s,13,title)+9,y,11,DIM,numbers)
 for i in all.size():
  var box:=Rect2(389+112.6*(i%6),y+16+43.4*floori(i/6.),107,38)
  var lit:bool=records.codex.has(all[i][0])
  note("tip:codex",box,[all[i][1]]+all[i][2] if lit else ["？？？","英雄带过一件后点亮"])
  draw_rect(box,WELL)
  rim(box,Color(GOLD,.6 if lit else .2))
  tx(fit(all[i][1],97.,12) if lit else "？",box.get_center().x,box.get_center().y,12,LIGHT if lit else FAINT,body,true)
 return y+16+43.4*ceili(all.size()/6.)+22

# Cards in two columns, each a picture, a name and what it does. Rows are as high as their longer card.
func cards(s:String,list:Array,y:float)->float:
 tx(s,389,y,13,TITLE,title)
 y+=17
 for i in range(0,list.size(),2):
  var h:=62.
  var pair:=list.slice(i,i+2)
  for c in pair:
   c[4]=game.hud.split_words(c[3],302.)
   h=maxf(h,38.+16.*c[4].size())
  for j in pair.size():
   var c:Array=pair[j]
   var box:=Rect2(389+338.4*j,y,331.6,h)
   draw_rect(box,WELL)
   rim(box,Color(GOLD,.25))
   portrait(c[0],c[1],Rect2(box.position+Vector2(9,8.5),Vector2(45,45)))
   tx(c[2],box.position.x+66,y+17,13,TITLE,title)
   if c[5]!="":rtx(c[5],box.end.x-10,y+17,10,FAINT)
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
  if not words.ends_with("。"):words+="。"
  if d.damage>0:words+="攻击 %d，射程 %s，每 %s 秒一次。"%[roundi(d.damage),measure(d.range),measure(d.rate)]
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
 cards("破城的尸潮",[
  foe.call("spitter","第 %d 波起"%spit.from,"%s 米外吐腐液，专打士兵，伤不到建筑。让箭塔和狙击手先点掉。"%measure(c.units[Ids.unit("spitter")].range)),
  foe.call("bloat","第 %d 波起"%crowd.bloat.from,"死时炸开，毒伤 %s 米内的士兵。用弓箭远远射死它。"%measure(crowd.bloat.r)),
  foe.call("ram","第 %d 波起"%crowd.ram.from,"扛着巨木，砸木质建筑的伤害是 %d 倍。外圈换成石墙。"%roundi(crowd.ram.times)),
  foe.call("breaker","普通难度起，第 %d 波起"%crowd.breaker.from,"撞上第一座建筑就自爆，伤害 %d。走得慢，在它靠近城墙前打倒它。"%roundi(crowd.breaker.site)),
  foe.call("witch","困难难度起，第 %d 波起"%crowd.witch.from,"自己不动手，每 %d 秒复活身边至多 %d 具尸体。优先点掉它。"%[roundi(crowd.witch.every),crowd.witch.count]),
  foe.call("elite","第 %d 波起"%elite.from,"夜里混在尸潮中，数量随波次和难度增加。跑得快，别让它绕到后排。"),
  foe.call("champion","每 %d 波一头"%elite.champEvery,"血厚攻高，一路砸墙。集中火力，用石墙拖住它。"),
  foe.call("plague-king","最终波","最后一波带队总攻，击退它就能守住孤城。")],159)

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
 y=cards("五大灾厄",list,y+12)
 var woken:=[]
 for i in WOKEN:
  var form:Dictionary=game.catalog.war.forms[i]
  var k:int=Ids.lord_kind(i)
  woken.append([false,k,game.catalog.units[k].name,WOKEN[i],[],form.clips[3].name])
 cards("觉醒之后",woken,y)

# ---- Guide.
func guide_page()->void:
 sheet_title("战备指南","玩法与按键")
 var hero:=key_text("hero")
 var tiles:=[
  [true,Ids.site("tower"),"领土扩充与原地重建","箭塔、兵营与火盆向外延伸建造领土，建筑倒塌后可以原地重建。","指挥中心提供基础领土，箭塔、兵营和火盆等都会向外扩充；建筑倒塌后立即腾空，可原地重建"],
  [true,Ids.site("house"),"建筑驻军与防线协同","选中士兵右键指挥中心或箭塔进驻，在建筑里射击并受到保护。","选中建筑可以逐个撤出，也可以一键撤出全员"],
  [false,Ids.unit("ranger"),"英雄技能与 12 格背包",hero+" 选中英雄施放技能；上 6 格提供属性，下 6 格是背包，多出的装备可以锻造、出售或分解。","%s 打开装备与背包；左键穿脱，右键锻造，Shift 加左键移动"%key_text("inventory")],
  [false,Ids.unit("walker-a"),"昼夜尸潮与野怪清野","每波入夜来袭，最后一波尸王带队总攻。清剿野怪营地可以得到装备和经验。","夜里僵尸更快更强，我方视野缩小；击杀营地首领会掉落装备"]]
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
 key_card("镜头控制",389,319,[[[k.call("camUp")+k.call("camLeft")+k.call("camDown")+k.call("camRight"),"屏边"],"平移视角","方向键或鼠标贴近窗口边缘移动镜头"],
  [["滚轮",k.call("turnLeft")+"/"+k.call("turnRight")],"缩放 · 旋转视角"],[[k.call("home"),k.call("focus")],"回基地 · 聚焦选中"]])
 key_card("快速建造",977,319,[[["1–0"],"未选中编队时直接选取建筑","打开建造菜单后，数字键对应当前页的格子"],
  [[k.call("tab0"),"拖动"],"建造栏 · 连续成排铺设"],[["repair","upgrade","remove"].map(k),"修理 / 升级 / 拆除"]])
 key_card("单位与英雄",389,471,[[skills,"选英雄 · 施放技能","Shift 加技能键开关自动施放"],
  [[k.call("all"),k.call("idle")],"全军 / 闲置"],[["1–9"],"选中编队","Ctrl 加数字建立编队，双击跳转"]])
 key_card("战局与存档",977,471,[[["pause","faster","slower"].map(k),"暂停 · 加速 / 减速"],[[k.call("skip"),k.call("bare")],"提前来袭 · 隐藏界面"],
  [["save","load"].map(k),"快速存档 / 读档"]])
 var link:="修改按键 →"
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
  var v:float=RULE_ROWS[part[1]][2][int(part[2])]
  var next:Dictionary=Prefs.rules.options.duplicate()
  next.erase(part[1])
  if not is_equal_approx(base_rules(Prefs.rules.preset)[part[1]],v):next[part[1]]=v
  set_rules(Prefs.rules.preset,next)
 else:return super.menu_act(id)
 return true

func set_rules(key:String,options:Dictionary)->void:
 Prefs.rules={"preset":key,"options":options}
 Prefs.store()
