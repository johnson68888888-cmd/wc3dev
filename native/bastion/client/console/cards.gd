# Draw group, building and enemy cards in the selection panel.
extends "res://console/fighters.gd"

func party()->Dictionary:
 var list:Array=state.console.parties
 for p in list:
  if int(p.k)==active_kind:return p
 return list[0] if not list.is_empty() else {}

func group_card()->void:
 var lead:=party()
 if lead.is_empty():return
 active_kind=int(lead.k)
 subgroup_tabs(state.console.parties,active_kind)
 member_grid()
 rule(993,656,0,214)
 portrait(false,active_kind,Rect2(1082,684,103,103))
 var u:Dictionary=lead.lead
 var full:=fighter_rows(u,rules.units[active_kind])
 var rows:=[full[0],full[1],full[2],[tr("击杀"),str(int(lead.kills)),"",true,{"t":tr("击杀"),"lines":[tr("这一类士兵的击杀总数")]}]]
 for i in 4:
  var r:Array=rows[i]
  var left:=1009.+131.*(i%2)
  var y:=816.+24.*floori(i/2.)
  tx(r[0],left,y,11,DIM)
  rtx(str(r[1]),left+118,y,12,INK,numbers)
  if r[2]!="":rtx(r[2],left+114-width_of(str(r[1]),12,numbers),y+1,9,UP if r[3] else EMBER,numbers)
  note("block",Rect2(left,y-9,122,20),[r[4]])

var tab_labels:=PackedStringArray()
var tab_widths:=PackedFloat32Array()

func subgroup_tabs(kinds:Array,active:int,groups:Dictionary={})->void:
 var forts:=not groups.is_empty()
 if tab_labels.size()!=kinds.size():
  tab_labels.resize(kinds.size())
  tab_widths.resize(kinds.size())
 var from:=0
 var chosen:=0
 for i in kinds.size():
  var k:int=kinds[i] if forts else kinds[i].k
  var d:Dictionary=rules.buildings[k] if forts else rules.units[k]
  tab_labels[i]="%s %d"%[d.name,groups[k].size() if forts else kinds[i].n]
  tab_widths[i]=minf(584.,width_of(tab_labels[i],12)+13.)
  if k==active:chosen=i
 # Leave space for both arrows even when the last visible chip is selected.
 var used:=0.
 for i in chosen+1:
  used+=tab_widths[i]+8.
  while used>592. and from<i:
   used-=tab_widths[from]+8.
   from+=1
 var x:=341.
 for i in range(maxi(0,from-1),kinds.size()):
  var id:="ward_tab_%d"%groups[kinds[i]][0].id if forts else "kind%d"%kinds[i].k
  var words:=tab_labels[i]
  var w:=tab_widths[i]
  if i<from or x+w>962.:
   chip(id,"<" if i<from else ">",Rect2(x,645,26,25),false,[{"t":words}])
   if i>=from:break
   x+=30.
   continue
  var help:={"t":words,"foot":tr("点击切换子组 · Ctrl 点击只保留此类")}
  if not forts:
   var p:Dictionary=kinds[i]
   help.sub=tr("平均生命 {0}%").format([roundi(100.*p.hp/maxf(p.max,1.))])
   help.foot=tr("点击：切换子组（保留全部） · Ctrl 点击：只保留此类")
  chip(id,words,Rect2(x,645,w,25),i==chosen,[help])
  x+=w+8.

func member_grid()->void:
 var data:=roster()
 var n:=floori(data.size()/float(ROLL))
 var lines:=ceili(n/float(PER))
 roll_row=clampi(roll_row,0,maxi(0,lines-3))
 for i in mini(PER*3,n-roll_row*PER):
  var j:=(roll_row*PER+i)*ROLL
  var k:=int(data[j+1])
  var box:=Rect2(341+(i%PER)*63.3,677+floori(i/float(PER))*63.3,57,57)
  var hot:=box.has_point(pointer)
  var art:=portrait_art(false,k)
  draw_rect(box,WELL)
  tile(art[0],int(art[1]),int(art[2]),int(art[3]),box)
  rim(box,LIGHT if hot else (GOLD if k==active_kind else Color(GOLD,.35)),1.6 if hot or k==active_kind else 1.)
  medals(box,int(data[j+3]))
  var life:float=data[j+2]
  draw_rect(Rect2(box.position.x+3,box.end.y-6,51,3),Color(0,0,0,.85))
  draw_rect(Rect2(box.position.x+3,box.end.y-6,51.*life,3),life_ink(life)[0])
  note("member%d"%int(data[j]),box,[{"t":rules.units[k].name,"sub":tr("生命 {0}%").format([roundi(life*100.)]),
   "foot":tr("Shift 点击：移出选择 · Ctrl 点击：只选同类")}] if hot else [])
 if lines>3:
  var track:=Rect2(977,677,4,185)
  draw_rect(track,Color(0,0,0,.6))
  draw_rect(Rect2(track.position+Vector2(0,185.*roll_row/lines),Vector2(4,185.*3/lines)),GOLD)

# The wheel turns the page of a large group. Input asks here before it zooms.
func scroll(p:Vector2,dir:int)->bool:
 var halls=game.s.console.workshops
 var total:=int(halls.total if halls!=null else game.s.count)
 if total<2 or p.y<span.y-265.*bar_fit():return false
 var data_rows:=ceili(total/float(PER))
 roll_row=clampi(roll_row+dir,0,maxi(0,data_rows-3))
 queue_redraw()
 return true

# ---- Buildings.
@onready var FORT_NAMES:={"wall":tr("城墙"),"defense":tr("防御建筑"),"army":tr("军事建筑"),"economy":tr("经济建筑"),
 "wonder":tr("奇迹建筑"),"arcane":tr("奥术塔"),"machines":tr("机械塔"),"power":tr("电力设施"),"support":tr("辅助建筑")}
func fort_kind(k:int,d:Dictionary)->String:
 var key:String=d.uid.trim_prefix("core:")
 if key in ["wall","swall","gate"]:return "wall"
 if key=="lordAltar":return "wonder"
 if d.model.begins_with("spire-"):return "arcane"
 if d.model.begins_with("mech-"):return "machines" if d.range>0 else "power"
 if d.damage>0:return "defense"
 if not d.train.is_empty() or k in Ids.halls or k==Ids.site("altar"):return "army"
 return "economy" if d.income[0]>0 or d.income[1]>0 or d.pop>0 or key in ["saw","warehouse"] else "support"

func site_card(b:Dictionary)->void:
 var k:int=b.k
 var d:=plan_for(k,b.tier)
 var base:Dictionary=rules.buildings[k]
 var ready:bool=b.progress>=1.
 big_portrait(true,k,str(int(b.tier)+1) if ready else "")
 var about:String=d.get("note","")
 note("locate",Rect2(341,650,140,140),[{"t":d.name,"lines":[about if about!="" else base.get("help","")],
  "foot":tr("点击定位")}])
 heading(d.name,FORT_NAMES[fort_kind(k,base)])
 hp_row(b.hp,b.max,0.)
 if not ready:
  tx(tr("建造中"),495,718,12,WARM,title)
  gauge(Rect2(495,730,247,12),b.progress,[WARM,WARM.darkened(.5)],"%d%%"%floori(100*b.progress))
 elif not b.queue.is_empty():queue_row(b)
 var good:=[]
 var bad:=[]
 if b.repair:good.append(PLIGHTS.mending.slice(0,3)+[0,1])
 if b.burning:bad.append(PLIGHTS.fire.slice(0,3)+[0,-1])
 if b.mech!=null and ready:current(b.mech,good,bad)
 plight_row(good,bad)
 if b.follow!=null and not b.busy:
  tx(tr("集结点跟随单位"),495,832,12,BLUE,title)
 elif b.busy:tx(tr("研究中"),495,832,12,WARM,title)
 if b.winter:tx(tr("凛冬升级  {0} 秒").format([ceili(b.winter/20.)]),495,832,12,BLUE,title)
 rule(817,646,0,236)
 if b.seats>0:rule(1068,646,0,236)
 building_facts(b,d,k,base)

func building_facts(b:Dictionary,d:Dictionary,k:int,base:Dictionary)->void:
 var g:Dictionary=rules.studies.garrison
 var crew:int=b.crew.size()
 var row:=0
 if d.damage>0:
  var atk:=kind_of(d.attack,ATTACKS)
  var add_hit:float=g.dmg*crew
  var full:float=(d.damage+add_hit)*state.bonus.damage
  var change:=delta_text(full-base.damage,0)
  great(0,"atk:"+atk,tr("攻击"),str(roundi(full)),change,true,attack_help(atk,part_rows(measure(base.damage),change,
   str(roundi(full)),true,tr("升级、科技与驻军"))))
  row=1
 var arm:=kind_of(d.shield,ARMOURS)
 var cut:=roundi(g.armor*crew*100.)
 var mail:=armour_help(arm,d.armor)
 if cut>0:mail.lines.append(tr("驻军使受到的伤害 -{0}%").format([int(cut)]))
 great(row,"arm:"+arm,tr("护甲"),ARMOURS[arm],"-%d%%"%cut if cut>0 else ("%d"%d.armor if d.armor else ""),true,mail)
 var facts:=[]
 if d.damage>0:
  var reach:float=d.range+state.bonus.range+g.range*crew
  facts.append([tr("射程"),measure(snappedf(reach,.1)),delta_text(reach-base.range),true,{"t":tr("射程"),
   "lines":[tr("攻击的最远距离，米")],
   "rows":part_rows(measure(base.range),delta_text(reach-base.range),measure(reach),true,tr("升级、科技与驻军"))}])
  var rate:float=d.rate*state.bonus.rate
  facts.append([tr("攻速"),written(rate,"s"),delta_text(rate-base.rate,2,"s"),rate<base.rate,
   {"t":tr("攻速"),"lines":[tr("每 {0} 秒攻击一次").format([measure(snappedf(rate,.01))])]}])
 if d.get("multi",1)>1:facts.append([tr("目标数"),str(int(d.multi)),"",true,{"t":tr("目标数"),"lines":[tr("一次攻击能打中的敌人数")]}])
 if d.income[0]:facts.append([tr("金币"),"+%s"%measure(d.income[0]),"",true,{"t":tr("金币"),
  "lines":[tr("每 {0} 秒产出").format([int(rules.income)])]}])
 if d.income[1]:facts.append([tr("木材"),"+%s"%measure(d.income[1]),"",true,{"t":tr("木材"),
  "lines":[tr("每 {0} 秒产出").format([int(rules.income)])]}])
 if k==Ids.site("saw"):
  facts.append([tr("林木"),str(int(b.trees)),"",true,{"t":tr("林木"),"lines":[tr("采伐范围内还能砍的树，半径 {0} 米").format([
   measure(d.saw[0])])]}])
 if d.pop:facts.append([tr("人口"),"+%d"%d.pop,"",true,{"t":tr("人口"),"lines":[tr("提高人口上限")]}])
 if d.has("sight"):facts.append([tr("视野"),measure(d.sight),"",true,{"t":tr("视野"),"lines":[tr("能看清的距离，米")]}])
 if b.spire!=null:tower_facts(facts,core_key(base),b.spire)
 if b.mech!=null:machine_facts(facts,b.mech)
 if k not in Ids.halls:ledger(facts,719. if row==1 else 686.)
 if b.seats>0:garrison(b)

func core_key(d:Dictionary)->String:
 return d.uid.trim_prefix("core:")

# What a tower of the arcane court holds: who hands it spells, what a dome still bears, how full the high tower is.
func tower_facts(facts:Array,key:String,told:Array)->void:
 var help:={"t":tr("奥术接力"),"lines":[tr("魔力源泉 24 米内的奥术塔互相接力")]}
 if key=="arcane-well":facts.push_front([tr("接力"),tr("{0} 座").format([int(told[0])]),"",true,help])
 else:facts.push_front([tr("魔力源泉"),tr("已连接") if told[0]>0 else tr("未连接"),"",told[0]>0,help])
 if key=="arcane-barrier":facts.push_front([tr("护盾"),str(roundi(told[1])),"",true,{"t":tr("护盾"),
  "lines":[tr("吸收满后碎裂，20 秒后重生")]}])
 if key=="doom-obelisk":facts.push_front([tr("蓄能"),"%d%%"%floori(told[1]*100.),"",true,{"t":tr("蓄能"),
  "lines":[tr("蓄满后召下群星")]}])

# Current it gives or takes, and what a shield still bears.
func machine_facts(facts:Array,m:Dictionary)->void:
 if m.ward:
  facts.push_front([tr("护盾"),"0" if m.gone>0. else str(ceili(m.left)),"",m.gone<=0.,
   {"t":tr("护盾"),"lines":[tr("最多吸收 {0}").format([int(m.bears)]),tr("打破后 {0} 秒重启").format([
    int(rules.sky.yard.ward.down)])]}])
 facts.push_front([tr("发电") if m.power>0 else tr("耗电"),str(absi(int(m.power))),"",true,{"t":tr("电力"),
  "lines":[tr("全图共用一套电力，不用接线")]}])

func current(m:Dictionary,good:Array,bad:Array)->void:
 if m.off:bad.append(["status:switchedOff",tr("已停用"),tr("停用命令让出了电力"),0,0])
 elif not m.run:bad.append(["status:unpowered",tr("缺电"),tr("多建发电设施，或停用别的机械设施"),0,-1])
 elif m.over:good.append(["status:overdrive",tr("超载"),tr("附近的超载装置让它更快"),roundi(m.rush*20.),1])

const BATCH=5

func training_price(k:int)->Dictionary:
 return rules.champion.revive if k in Ids.heroes and state.hero==k else rules.units[k]

func batchable(k:int)->bool:
 return k not in Ids.heroes and site.k!=Ids.site("lordAltar")

# Repeat the existing group order. The worker still validates every order, including concurrent spending.
func recruit_batch(k:int)->void:
 var d:Dictionary=rules.units[k]
 var count:=BATCH
 if d.gold>0:count=mini(count,floori(state.gold/d.gold))
 if d.wood>0:count=mini(count,floori(state.wood/d.wood))
 if d.pop>0:count=mini(count,floori((state.pop[1]-state.pop[0])/d.pop))
 var room:=0
 for b in state.sites:
  if b.k==site.k and b.marked and b.progress>=1. and not b.busy:
   room=maxi(room,int(rules.build.queue)-b.queue.size())
 for i in mini(room,count):
  if not game.order({"op":"train","k":k}):break

func queue_row(b:Dictionary)->void:
 var wait:=0.
 for i in b.queue.size():
  var k:int=b.queue[i]
  var d:Dictionary=rules.units[k]
  var price:=training_price(k)
  var whole:float=d.seconds
  wait+=whole*(1.-b.train) if i==0 else whole
  var box:=Rect2(495+i*40,712,34,34)
  portrait(false,k,box)
  if i==0:sweep(box,1.-b.train)
  if box.has_point(pointer):rim(box,EMBER,1.6)
  note("recede%d"%i,box,[{"t":tr("取消{0}").format([d.name]),"rows":[[tr("排队"),tr("第 {0} 个").format([
   int((i+1))]) if i else tr("训练中")],[tr("出兵"),tr("{0} 秒后").format([ceili(wait)])]],
   "lines":[tr("返还 {0} 金 {1} 木").format([int(price.gold),int(price.wood)])]}])
 gauge(Rect2(495,752,247,7),b.train,[WARM,WARM.darkened(.5)])

func garrison(b:Dictionary)->void:
 var crew:Array=b.crew
 var g:Dictionary=rules.studies.garrison
 var lines:=[tr("选中士兵，右键点击这座建筑让他们进驻"),tr("驻军用自己的武器射击，射程 +{0}").format([measure(g.shotRange)]),tr("着火时自动撤出")]
 var rows:=[]
 for a in [[tr("当前加成"),crew.size()],[tr("每名驻军"),1]]:
  if a[1]==0:continue
  var gun:bool=plan_for(b.k,b.tier).damage>0
  var damage:=roundi(g.armor*a[1]*100.)
  var gain:=tr("射程 +{0} 攻击 +{1} 受伤 -{2}%").format([measure(g.range*a[1]),measure(g.dmg*a[1]),damage]) if gun \
   else tr("受伤 -{0}%").format([damage])
  rows.append([a[0],gain])
 var help:={"t":tr("驻军"),"lines":lines,"rows":rows}
 tx(tr("驻军"),1082,656,13,TITLE,title)
 rtx("%d / %d"%[crew.size(),b.seats],1260,656,13,INK,numbers)
 note("block",Rect2(1082,646,178,20),[help])
 var many:bool=b.seats>=5
 var side:=40. if many else 50.
 var per:=4 if many else 3
 for j in int(b.seats):
  var box:=Rect2(1082+(j%per)*(side+5),671+floori(float(j)/per)*(side+5),side,side)
  if j>=crew.size():
   sock(box)
   note("block",box,[help])
   continue
  var u:Array=crew[j]
  portrait(false,u[0],box)
  bar(Rect2(box.position.x+3,box.end.y-6,side-6,3),u[1]/u[2],life_ink(u[1]/u[2])[0])
  note("unload%d"%j,box,[{"t":rules.units[u[0]].name,"rows":[[tr("生命"),"%d / %d"%[ceili(u[1]),u[2]]],
   [tr("击杀"),int(u[3])]],
   "foot":tr("点击撤出")}])
  if box.has_point(pointer):rim(box,LIGHT)
 if crew.is_empty():return
 var y:float=678.+ceilf(b.seats/float(per))*(side+5)
 var out:=Rect2(1082,minf(y,855.),78,22)
 note("unload",out,[{"t":tr("全部撤出"),"lines":[tr("驻军离开这座建筑")]}])
 plate(out,out.has_point(pointer))
 mark("unload",Rect2(out.position+Vector2(8,5),Vector2(12,12)),INK)
 tx(tr("全部撤出"),out.position.x+25,out.get_center().y,11,INK)
