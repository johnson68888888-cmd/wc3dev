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
 var x:=341.
 var kinds:Array=state.console.parties
 var labels:=kinds.map(func(p):return "%s %d"%[rules.units[p.k].name,p.n])
 var widths:=labels.map(func(s):return width_of(s,10)+13.)
 # A long row starts late enough to show the chosen kind.
 var from:=0
 var run:=0.
 for i in kinds.size():
  run+=widths[i]+8.
  while run>600. and from<i:
   run-=widths[from]+8.
   from+=1
  if int(kinds[i].k)==active_kind:break
 if from>0:
  chip("kind%d"%kinds[from-1].k,"‹",Rect2(x,647,16,20),false,[{"t":labels[from-1]}])
  x+=20.
 for i in range(from,kinds.size()):
  var p:Dictionary=kinds[i]
  var words:String=labels[i]
  var w:float=widths[i]
  if x+w>964.:
   chip("kind%d"%p.k,"›",Rect2(x,647,16,20),false,[{"t":words}])
   break
  chip("kind%d"%p.k,words,Rect2(x,647,w,20),int(p.k)==active_kind,
   [{"t":words,"sub":"平均生命 %d%%"%roundi(100.*p.hp/maxf(p.max,1.)),
   "foot":"点击：切换子组（保留全部） · Ctrl 点击：只保留此类"}])
  x+=w+8.
 member_grid()
 rule(993,656,0,214)
 portrait(false,active_kind,Rect2(1082,684,103,103))
 var u:Dictionary=lead.lead
 var full:=fighter_rows(u,rules.units[active_kind])
 var rows:=[full[0],full[1],full[2],["击杀",str(int(lead.kills)),"",true,{"t":"击杀","lines":["这一类士兵的击杀总数"]}]]
 for i in 4:
  var r:Array=rows[i]
  var left:=1009.+131.*(i%2)
  var y:=816.+24.*floori(i/2.)
  tx(r[0],left,y,11,DIM)
  rtx(str(r[1]),left+118,y,12,INK,numbers)
  if r[2]!="":rtx(r[2],left+114-width_of(str(r[1]),12,numbers),y+1,9,UP if r[3] else EMBER,numbers)
  note("block",Rect2(left,y-9,122,20),[r[4]])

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
  note("member%d"%int(data[j]),box,[{"t":rules.units[k].name,"sub":"生命 %d%%"%roundi(life*100.),
   "foot":"Shift 点击：移出选择 · Ctrl 点击：只选同类"}] if hot else [])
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
func fort_kind(k:int,d:Dictionary)->String:
 var key:String=d.uid.trim_prefix("core:")
 if key in ["wall","swall","gate"]:return "城墙"
 if key=="lordAltar":return "奇迹建筑"
 if d.model.begins_with("spire-"):return "奥术塔"
 if d.model.begins_with("mech-"):return "机械塔" if d.range>0 else "电力设施"
 if d.damage>0:return "防御建筑"
 if not d.train.is_empty() or k in Ids.halls or k==Ids.site("altar"):return "军事建筑"
 return "经济建筑" if d.income[0]>0 or d.income[1]>0 or d.pop>0 or key in ["saw","warehouse"] else "辅助建筑"

func site_card(b:Dictionary)->void:
 var k:int=b.k
 var d:=plan_for(k,b.tier)
 var base:Dictionary=rules.buildings[k]
 var ready:bool=b.progress>=1.
 big_portrait(true,k,str(int(b.tier)+1) if ready else "")
 var about:String=d.get("note","")
 note("locate",Rect2(341,650,140,140),[{"t":d.name,"lines":[about if about!="" else base.get("help","")],
  "foot":"点击定位"}])
 heading(d.name,fort_kind(k,base))
 hp_row(b.hp,b.max,0.)
 if not ready:
  tx("建造中",495,718,12,WARM,title)
  gauge(Rect2(495,730,247,12),b.progress,[WARM,WARM.darkened(.5)],"%d%%"%floori(100*b.progress))
 elif not b.queue.is_empty():queue_row(b)
 var good:=[]
 var bad:=[]
 if b.repair:good.append(PLIGHTS.mending.slice(0,3)+[0,1])
 if b.burning:bad.append(PLIGHTS.fire.slice(0,3)+[0,-1])
 if b.mech!=null and ready:current(b.mech,good,bad)
 plight_row(good,bad)
 if b.follow!=null and not b.busy:
  tx("集结点跟随单位",495,832,12,BLUE,title)
 elif b.busy:tx("研究中",495,832,12,WARM,title)
 if b.winter:tx("凛冬升级  %d 秒"%ceili(b.winter/20.),495,832,12,BLUE,title)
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
  great(0,"atk:"+atk,"攻击",str(roundi(full)),change,true,attack_help(atk,part_rows(measure(base.damage),change,
   str(roundi(full)),true,"升级、科技与驻军")))
  row=1
 var arm:=kind_of(d.shield,ARMOURS)
 var cut:=roundi(g.armor*crew*100.)
 var mail:=armour_help(arm,d.armor)
 if cut>0:mail.lines.append("驻军使受到的伤害 -%d%%"%cut)
 great(row,"arm:"+arm,"护甲",ARMOURS[arm],"-%d%%"%cut if cut>0 else ("%d"%d.armor if d.armor else ""),true,mail)
 var facts:=[]
 if d.damage>0:
  var reach:float=d.range+state.bonus.range+g.range*crew
  facts.append(["射程",measure(snappedf(reach,.1)),delta_text(reach-base.range),true,{"t":"射程","lines":["攻击的最远距离，米"],
   "rows":part_rows(measure(base.range),delta_text(reach-base.range),measure(reach),true,"升级、科技与驻军")}])
  var rate:float=d.rate*state.bonus.rate
  facts.append(["攻速",measure(snappedf(rate,.01))+"s",delta_text(rate-base.rate,2,"s"),rate<base.rate,
   {"t":"攻速","lines":["每 %s 秒攻击一次"%measure(snappedf(rate,.01))]}])
 if d.get("multi",1)>1:facts.append(["目标数",str(int(d.multi)),"",true,{"t":"目标数","lines":["一次攻击能打中的敌人数"]}])
 if d.income[0]:facts.append(["金币","+%s"%measure(d.income[0]),"",true,{"t":"金币","lines":["每 %d 秒产出"%rules.income]}])
 if d.income[1]:facts.append(["木材","+%s"%measure(d.income[1]),"",true,{"t":"木材","lines":["每 %d 秒产出"%rules.income]}])
 if k==Ids.site("saw"):
  facts.append(["林木",str(int(b.trees)),"",true,{"t":"林木","lines":["采伐范围内还能砍的树，半径 %s 米"%measure(d.saw[0])]}])
 if d.pop:facts.append(["人口","+%d"%d.pop,"",true,{"t":"人口","lines":["提高人口上限"]}])
 if d.has("sight"):facts.append(["视野",measure(d.sight),"",true,{"t":"视野","lines":["能看清的距离，米"]}])
 if b.spire!=null:tower_facts(facts,core_key(base),b.spire)
 if b.mech!=null:machine_facts(facts,b.mech)
 if k not in Ids.halls:ledger(facts,719. if row==1 else 686.)
 if b.seats>0:garrison(b)

func core_key(d:Dictionary)->String:
 return d.uid.trim_prefix("core:")

# What a tower of the arcane court holds: who hands it spells, what a dome still bears, how full the high tower is.
func tower_facts(facts:Array,key:String,told:Array)->void:
 var help:={"t":"奥术接力","lines":["魔力源泉 24 米内的奥术塔互相接力"]}
 if key=="arcane-well":facts.push_front(["接力","%d 座"%int(told[0]),"",true,help])
 else:facts.push_front(["魔力源泉","已连接" if told[0]>0 else "未连接","",told[0]>0,help])
 if key=="arcane-barrier":facts.push_front(["护盾",str(roundi(told[1])),"",true,{"t":"护盾","lines":["吸收满后碎裂，20 秒后重生"]}])
 if key=="doom-obelisk":facts.push_front(["蓄能","%d%%"%floori(told[1]*100.),"",true,{"t":"蓄能","lines":["蓄满后召下群星"]}])

# Current it gives or takes, and what a shield still bears.
func machine_facts(facts:Array,m:Dictionary)->void:
 if m.ward:
  facts.push_front(["护盾","0" if m.gone>0. else str(ceili(m.left)),"",m.gone<=0.,
   {"t":"护盾","lines":["最多吸收 %d"%int(m.bears),"打破后 %d 秒重启"%int(rules.sky.yard.ward.down)]}])
 facts.push_front(["发电" if m.power>0 else "耗电",str(absi(int(m.power))),"",true,{"t":"电力","lines":["全图共用一套电力，不用接线"]}])

func current(m:Dictionary,good:Array,bad:Array)->void:
 if m.off:bad.append(["status:switchedOff","已停用","停用命令让出了电力",0,0])
 elif not m.run:bad.append(["status:unpowered","缺电","多建发电设施，或停用别的机械设施",0,-1])
 elif m.over:good.append(["status:overdrive","超载","附近的超载装置让它更快",roundi(m.rush*20.),1])

func queue_row(b:Dictionary)->void:
 var wait:=0.
 for i in b.queue.size():
  var k:int=b.queue[i]
  var d:Dictionary=rules.units[k]
  var whole:float=d.seconds
  wait+=whole*(1.-b.train) if i==0 else whole
  var box:=Rect2(495+i*40,712,34,34)
  portrait(false,k,box)
  if i==0:sweep(box,1.-b.train)
  if box.has_point(pointer):rim(box,EMBER,1.6)
  note("recede%d"%i,box,[{"t":"取消"+d.name,"rows":[["排队","第 %d 个"%(i+1) if i else "训练中"],["出兵","%d 秒后"%ceili(wait)]],
   "lines":["返还 %d 金 %d 木"%[d.gold,d.wood]]}])
 gauge(Rect2(495,752,247,7),b.train,[WARM,WARM.darkened(.5)])

func garrison(b:Dictionary)->void:
 var crew:Array=b.crew
 var g:Dictionary=rules.studies.garrison
 var lines:=["选中士兵，右键点击这座建筑让他们进驻","驻军用自己的武器射击，射程 +%s"%measure(g.shotRange),"着火时自动撤出"]
 var rows:=[]
 for a in [["当前加成",crew.size()],["每名驻军",1]]:
  if a[1]==0:continue
  var gun:bool=plan_for(b.k,b.tier).damage>0
  rows.append([a[0],("射程 +%s 攻击 +%s "%[measure(g.range*a[1]),measure(g.dmg*a[1])] if gun else "")+"受伤 -%d%%"%roundi(
   g.armor*a[1]*100.)])
 var help:={"t":"驻军","lines":lines,"rows":rows}
 tx("驻军",1082,656,13,TITLE,title)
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
  note("unload%d"%j,box,[{"t":rules.units[u[0]].name,"rows":[["生命","%d / %d"%[ceili(u[1]),u[2]]],["击杀",int(u[3])]],
   "foot":"点击撤出"}])
  if box.has_point(pointer):rim(box,LIGHT)
 if crew.is_empty():return
 var y:float=678.+ceilf(b.seats/float(per))*(side+5)
 var out:=Rect2(1082,minf(y,855.),78,22)
 note("unload",out,[{"t":"全部撤出","lines":["驻军离开这座建筑"]}])
 plate(out,out.has_point(pointer))
 mark("unload",Rect2(out.position+Vector2(8,5),Vector2(12,12)),INK)
 tx("全部撤出",out.position.x+25,out.get_center().y,11,INK)

# ---- Enemies.
func enemy_card(u:Dictionary)->void:
 if u.has("building"):
  fort_card(u)
  if u.has("study"):
   var study:Dictionary=rules.colony.mutations.rows[u.study.row]
   plight_row([[study.icon,study.name+" · 变异中",study.tip,u.study.left,2]],[])
  return
 var d:Dictionary=rules.units[u.k]
 var leader:bool=int(u.k) in Ids.lords or int(u.k) in Ids.woken
 var side:="灾厄" if leader else ("营地守军" if u.camp else "尸潮")
 if state.company.multiple and state.company.flags[u.seat].city:side="敌方部队" if u.hostile else "友方部队"
 big_portrait(false,u.k)
 live_portrait(u.k,Rect2(341,650,140,140))
 note("inspect_center",Rect2(341,650,140,140),[{"t":d.name,"foot":"点击定位"}])
 heading(d.name.get_slice("·",d.name.count("·")),side,EMBER if u.hostile else BLUE)
 hp_row(u.hp,u.max,0.,{},FOE if u.hostile else MANA)
 var status:=""
 if leader:
  for a in state.war.actors:
   if Ids.lord_kind(a.form)!=int(u.k) or a.clip<3:continue
   var move:Dictionary=rules.war.forms[a.form].clips[a.clip]
   if move.has("name"):status="正在施放  "+move.name
 if status!="":tx(status,495,722,13,WARM,title)
 var bad:=[]
 if u.stun:bad.append(PLIGHTS.stun.slice(0,3)+[u.stun,-1])
 if u.fire:bad.append(PLIGHTS.burn.slice(0,3)+[u.fire,-1])
 var good:=[]
 for row in u.get("mutations",[]):
  var trait_row:Dictionary=rules.colony.mutations.rows[row]
  good.append([trait_row.icon,trait_row.name+" · 永久变异",trait_row.tip,0,2])
 plight_row(good,bad)
 rule(817,646,0,236)
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 var hit_gain:=delta_text(u.damage-d.damage,0)
 var mail:=delta_text(u.armor-d.armor)
 great(0,"atk:"+atk,"攻击",str(roundi(u.damage)),hit_gain,u.damage>d.damage,attack_help(atk,part_rows(measure(d.damage),
  hit_gain,str(roundi(u.damage)),true,"波次成长")))
 great(1,"arm:"+arm,"护甲",measure(snappedf(u.armor,.1)),mail,u.armor>d.armor,armour_help(arm,u.armor,
  part_rows(measure(d.armor),mail,measure(snappedf(u.armor,.1)),true,"波次成长")))
 ledger([["射程",measure(snappedf(u.range,.1)),"",true,{"t":"射程","lines":["攻击的最远距离，米"]}],
  ["攻速",measure(snappedf(d.rate,.01))+"s","",true,{"t":"攻速","lines":["每 %s 秒攻击一次"%measure(d.rate)]}],
  ["移速",measure(snappedf(u.speed,.1)),"",true,{"t":"移速","lines":["每秒移动的米数"]}],["状态","沉睡" if u.asleep else "警戒","",
   true,{"t":"沉睡" if u.asleep else "警戒","lines":["靠近或攻击会惊醒" if u.asleep else "正在活动"]}]])
