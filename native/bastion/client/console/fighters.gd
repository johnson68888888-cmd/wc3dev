# Combat figures and status rows for individual troops.
extends "res://console/dock.gd"

# Icon, name, what it does, whether it helps. Spells of the hero come from the champion's table.
@onready var PLIGHTS:={"haste":[["swordmaster",4,2,7],tr("嗜血极速"),tr("全军攻速与移速提升"),1],"double":[["icons-combat",
 4,4,4],tr("双倍伤害"),
 tr("全军攻击伤害翻倍（×2）"),1],
 "furnace":["status:furnace",tr("焚山光环"),tr("周围的敌军持续受到灼烧伤害"),2],
 "scorched":["status:scorched",tr("灼烧"),tr("正受焚山光环伤害，离开范围即可解除"),-1],
 "sunder":[["icons-stones-status",4,4,9],tr("破甲"),tr("护甲降低"),-1],"weak":[["icons-stones-status",4,
  4,8],tr("撕咬"),tr("护甲降低"),-1],
 "stun":[["icons-stones-status",4,4,5],tr("眩晕"),tr("无法移动和攻击"),-1],"chill":[["icons-stones-status",
  4,4,6],tr("减速"),tr("移动速度降低"),-1],
 "burn":[["icons-stones-status",4,4,7],tr("燃烧"),tr("持续受到伤害"),-1],"rest":[["icons-stones-status",4,4,1],tr("营地休整"),
  tr("在己方火光建筑、水井或指挥中心旁恢复生命，附近没有敌人时有效"),1],
 "fire":[["icons-stones-status",4,4,7],tr("着火"),tr("持续损失生命，水井可以扑灭"),-1],"mending":[["icons-stones-status",
  4,4,2],tr("修理中"),
  tr("正在恢复生命"),1]}
var active_kind:=-1
var roll_row:=0

func life_ink(t:float)->Array:
 return HP if t>.5 else ([WARM,WARM.darkened(.5)] if t>.25 else FOE)

func hp_row(now:float,most:float,regen:float,help:Dictionary={},pair:=[])->void:
 var t:=now/maxf(most,1.)
 hp_line(681,now,most,life_ink(t) if pair.is_empty() else pair,tr("+{0}/秒").format([
  measure(snappedf(regen,.1))]) if regen>0. else "")
 if not help.is_empty():note("block",Rect2(495,679,308,20),[help])

func delta_text(d:float,digits:=1,unit:="")->String:
 if Words.english and unit=="s":unit=" s"
 if absf(d)<.5*pow(.1,digits):return ""
 return ("+" if d>0. else "-")+measure(snappedf(absf(d),pow(.1,digits)))+unit

func part_rows(base:String,change:String,now:String,better:bool,from:=tr("科技、军衔与增益"))->Array:
 if change=="":return []
 return [[tr("基础"),base],[from,change,UP if better else EMBER],[tr("当前"),now]]

# A great figure: value, what was added, and the tip that says why.
func great(row:int,key:String,label:String,value:String,change:String,better:bool,help:Dictionary)->void:
 figure(row,key,label,value)
 var plain:=value.unicode_at(0)>255
 if change!="":tx(change,figure_x()+8+width_of(value,17 if plain else 22,title if plain else numbers),662.+33.*row,11,
  UP if better else EMBER,numbers)
 note("block",Rect2(830,648.+33.*row,225,29),[help])

# Rows of [label, value, change, better, help].
func ledger(rows:Array,top:=719.)->void:
 rule(830,top,225)
 for i in rows.size():
  var r:Array=rows[i]
  var x:=830.+118.*(i%2)
  var y:=stat_mid(top,i)
  var words:=str(r[1])
  var end:=x+107.
  if r.size()>2 and r[2]!="":
   rtx(r[2],end,y+1,9,UP if r[3] else EMBER,numbers)
   end-=width_of(r[2],9,numbers)+3.
  var latin:=words.unicode_at(0)<256
  var font:Font=numbers if latin else title
  var space:=end-x-width_of(words,12,font)-3.
  stat_name(r[0],space,x,y,11,i<4)
  rtx(words,end,y,12,INK,font)
  if r.size()>4:note("block",Rect2(x,y-9,108,18),[r[4]])

func attack_help(atk:String,rows:=[])->Dictionary:
 return {"t":tr("攻击 · {0}").format([ATTACKS[atk]]),"lines":versus(atk),"rows":rows}

func armour_help(arm:String,value:float,rows:=[])->Dictionary:
 var worth:float=minf(value,rules.soft.at)+maxf(value-rules.soft.at,0.)*rules.soft.rate
 var cut:float=1.-1./(1.+worth*rules.armor_k)
 return {"t":tr("护甲 · {0}").format([ARMOURS[arm]]),"lines":[tr("普通与溅射伤害减免 {0}%").format([
  roundi(cut*100.)]) if value>0. else tr("没有数值护甲")],"rows":rows}

func fighter_rows(u:Dictionary,d:Dictionary)->Array:
 var a:Dictionary=u.stat
 var b:Dictionary=u.base
 var add:=func(label:String,note_text:String,key:String,digits:int,unit:="",low:=false,scale:=1.)->Array:
  var now:float=a[key]*scale
  var was:float=b[key]*scale
  var change:=delta_text(now-was,digits,unit)
  var better:bool=(now<was) if low else (now>was)
  var show:=func(v:float)->String:return measure(snappedf(v,pow(.1,digits)))+unit
  return [label,show.call(now),change,better,{"t":label,"lines":[note_text],"rows":part_rows(show.call(was),change,
   show.call(now),better)}]
 var rows:=[add.call(tr("射程"),tr("攻击的最远距离，米"),"range",1),add.call(tr("攻速"),tr("每 {0} 秒攻击一次").format([
  measure(a.rate)]),"rate",2," s" if Words.english else "s",true),
  add.call(tr("移速"),tr("每秒移动的米数，上坡更慢"),"speed",1)]
 var sight:float=d.sight*state.sight
 rows.append([tr("视野"),measure(snappedf(sight,.1)),delta_text(sight-d.sight),sight>d.sight,
  {"t":tr("视野"),"lines":[tr("能看清的距离，米；夜晚和天气会缩短")],
  "rows":part_rows(measure(d.sight),delta_text(sight-d.sight),measure(snappedf(sight,.1)),false,tr("夜晚与天气"))}])
 if a.crit>0.:rows.append(add.call(tr("暴击"),tr("暴击造成 {0} 倍伤害").format([measure(a.mul)]),"crit",0,"%",false,100.))
 if a.evade>0.:rows.append(add.call(tr("闪避"),tr("受到的普攻有 {0}% 几率落空").format([roundi(a.evade*100.)]),
  "evade",0,"%",false,100.))
 rows.append(kill_row(u.score,rank_title(u)))
 return rows

func kill_row(score:float,rank:String)->Array:
 var lines:=[]
 if rank!="":lines.append(tr("军衔 {0}").format([rank]))
 for r in rules.studies.ranks:
  if r.kills>score:
   lines.append(tr("再击杀 {0} 名升为{1}").format([int(r.kills-score),r.name]))
   break
 return [tr("击杀"),str(int(score)),"",true,{"t":tr("击杀"),"lines":lines}]

func doing(u:Dictionary)->String:
 if u.hold:return "hold"
 var path:Array=state.orders.line
 return "stop" if path.is_empty() else path[0][0]

func medals(box:Rect2,n:int)->void:
 for i in n:
  var c:=box.position+Vector2(7.+i*9.,7.)
  var pts:=PackedVector2Array()
  for j in 10:pts.append(c+Vector2.UP.rotated(j*PI*.2)*(4.6 if j%2==0 else 2.))
  draw_circle(c,5.,Color(0,0,0,.6))
  draw_colored_polygon(pts,LIGHT)

func troop_card(u:Dictionary)->void:
 var k:int=u.k
 var d:Dictionary=rules.units[k]
 var a:Dictionary=u.stat
 var b:Dictionary=u.base
 big_portrait(false,k)
 live_portrait(k,Rect2(341,650,140,140))
 medals(Rect2(341,650,140,140),int(u.rank))
 note("locate",Rect2(341,650,140,140),[{"t":d.name,"foot":tr("点击定位")}])
 heading(d.name,rank_title(u))
 var hp_gain:float=u.max-b.hp
 var life:={"t":tr("生命"),"rows":part_rows(measure(b.hp),delta_text(hp_gain,0),measure(u.max),hp_gain>0.)}
 if a.regen+u.rest>0.:life.lines=[tr("每秒恢复 {0}").format([measure(snappedf(a.regen+u.rest,.1))])]
 hp_row(u.hp,u.max,a.regen+u.rest,life)
 var worth:=power(a)
 power_line(worth)
 note("block",Rect2(341,802,140,20),[{"t":tr("战力 {0}").format([
  roundi(worth)]),"lines":[tr("持续输出（含暴击、射程）、有效生命（含护甲、闪避）与移速的综合评分")]}])
 plights(u)
 rule(817,646,0,236)
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 var hit_gain:=delta_text(a.damage-b.damage,0)
 great(0,"atk:"+atk,tr("攻击"),str(roundi(a.damage)),hit_gain,a.damage>b.damage,attack_help(atk,
  part_rows(measure(b.damage),
  hit_gain,str(roundi(a.damage)),a.damage>b.damage)))
 var mail:=delta_text(a.armor-b.armor)
 great(1,"arm:"+arm,tr("护甲"),measure(snappedf(a.armor,.1)),mail,a.armor>b.armor,armour_help(arm,a.armor,
  part_rows(measure(b.armor),mail,measure(snappedf(a.armor,.1)),a.armor>b.armor)))
 var rows:=fighter_rows(u,d)
 var order:Array=DOING[doing(u)]
 rows.append([tr("状态"),order[0],"",true,{"t":order[0],"lines":[order[1]]}])
 ledger(rows)

# What works on the fighter now: helpful ones first, then the harmful after a rule.
func plights(u:Dictionary)->void:
 var good:=[]
 var bad:=[]
 for p in u.states:
  if p[0] is String:
   var row:Array=PLIGHTS[p[0]]
   (good if row[3]>0 else bad).append([row[0],row[1],row[2],p[1],row[3]])
  else:
   var sp:Dictionary=rules.champion.spells[int(p[0])]
   good.append([int(p[0]),sp.name,tr("英雄光环范围内生效"),0,2])
 if u.rest>0.:good.append([PLIGHTS.rest[0],PLIGHTS.rest[1],PLIGHTS.rest[2],0,1])
 plight_row(good,bad)

func plight_row(good:Array,bad:Array)->void:
 var x:=495.
 for i in good.size()+bad.size():
  if i==good.size() and i>0:
   line(x+1,853,0,20)
   x+=6.
  var p:Array=good[i] if i<good.size() else bad[i-good.size()]
  var box:=Rect2(x,852,23,23)
  if p[0] is Array:tile(p[0][0],p[0][1],p[0][2],p[0][3],box)
  elif p[0] is String:
   draw_rect(box,WELL)
   if ART.has(p[0]):icon(p[0],box)
   else:mark(p[0],box.grow(-2.),INK)
  else:skill_art(int(p[0])/5,int(p[0])%5,box,true)
  rim(box.grow(1.),[Color("#b0473a"),Color.WHITE,Color("#5f9c4a"),GOLD][int(p[4])+1],2.)
  var help:={"t":p[1],"lines":[p[2]]}
  if p[3]>0:
   var words:="%ds"%ceili(p[3]*.05)
   draw_rect(Rect2(x,866,23,9),Color(0,0,0,.7))
   tx(words,x+11.5,870.5,8,INK,numbers,true)
   help.rows=[[tr("剩余"),tr("{0} 秒").format(["%.1f"%(p[3]*.05)])]]
  note("block",box,[help])
  x+=30.

# ---- A group: one cell per fighter, kinds as tabs, the chosen kind's figures at the side.
const ROLL=4
const PER=10
func roster()->PackedFloat32Array:
 return game.sim.batch(-6)

# ---- Nothing selected: the whole army, the next wave, every damaged wall.
func dock_row(i:int,id:String,key:String,glyph_key:String,head:String,words:String,live:bool,ink:=INK,done:=-1.,
 help:={})->void:
 var box:=Rect2(354,648+i*77.,148,71)
 note(id if live else "block",box,[help] if not help.is_empty() else [])
 var hot:=live and box.has_point(pointer)
 plate(box,hot,false,live)
 var fade:=1. if live else .45
 var pic:=Rect2(box.position+Vector2(7,23),Vector2(25,25))
 draw_rect(pic,WELL)
 rim(pic,Color(GOLD,.45*fade))
 mark(glyph_key,pic.grow(-4.),Color(WARM,fade))
 tx(head,box.position.x+39,box.position.y+29,12,Color(LIGHT if hot else INK,fade),title)
 tx(fit(words,104,10),box.position.x+39,box.position.y+45,10,Color(ink if live else DIM,fade))
 rtx(key,box.end.x-5,box.position.y+9,8,Color(GOLD,fade),numbers)
 if done>=0.:draw_rect(Rect2(box.position.x+1,box.end.y-3,(box.size.x-2)*done,2),WARM)

var tab:=0
func idle_card()->void:
 rule(344,648,0,224)
 var out:=field_men()
 var inside:=int(state.allies)-out
 var men:=tr("{0} 野外 · {1} 驻守").format([int(out),int(inside)]) if inside>0 else (tr("{0} 名可用").format([
  int(out)]) if out>0 else tr("暂无士兵"))
 dock_row(0,"all",key_of("all"),"allsol",tr("全选士兵"),men,out>0,DIM)
 if state.company.wave:
  var last:bool=not state.endless and state.wave>=state.waveLimit
  var gone:float=1.-clampf(state.next/(20.*(rules.first if state.wave==0 else rules.gap)),0.,1.)
  dock_row(1,"skip",key_of("skip"),"callWave",tr("提前来袭"),tr("终波已至") if last else tr("{0} 后到达").format([
   clock_text(state.next+19)]),
   state.company.canSkip,DIM,-1. if last else gone,
   {"t":tr("提前来袭"),"key":key_of("skip"),"lines":[tr("下一波尸潮立即进攻") if state.company.canSkip else tr("上一波还在进场，稍后再叫")]})
 else:dock_row(1,"alert",key_of("home"),"keep",tr("指挥中心"),tr("镜头回到基地"),true,DIM)
 var bill:Array=state.console.bill
 var words:=tr("建筑完好") if bill[3]==0 else (tr("正在修理") if bill[0]==0 \
  else tr("{0} 处 · {1} 金 {2} 木").format(bill.slice(0,3)))
 dock_row(2,"mend_all",key_of("repair"),"repair",tr("全部修理"),words,bill[0]>0,EMBER if bill_poor() else DIM,
  -1.,bill_note())

# ---- Enemies.
func enemy_card(u:Dictionary)->void:
 if u.has("building"):
  fort_card(u)
  if u.has("study"):
   var study:Dictionary=rules.colony.mutations.rows[u.study.row]
   plight_row([[study.icon,tr("{0} · 变异中").format([study.name]),study.tip,u.study.left,2]],[])
  return
 var d:Dictionary=rules.units[u.k]
 var leader:bool=int(u.k) in Ids.lords or int(u.k) in Ids.woken
 var side:=tr("灾厄") if leader else (tr("营地守军") if u.camp else tr("尸潮"))
 if state.company.multiple and state.company.flags[u.seat].city:side=tr("敌方部队") if u.hostile else tr("友方部队")
 big_portrait(false,u.k)
 live_portrait(u.k,Rect2(341,650,140,140))
 note("inspect_center",Rect2(341,650,140,140),[{"t":d.name,"foot":tr("点击定位")}])
 heading(d.name.get_slice("·",d.name.count("·")),side,EMBER if u.hostile else BLUE)
 hp_row(u.hp,u.max,0.,{},FOE if u.hostile else MANA)
 var status:=""
 if leader:
  for a in state.war.actors:
   if Ids.lord_kind(a.form)!=int(u.k) or a.clip<3:continue
   var move:Dictionary=rules.war.forms[a.form].clips[a.clip]
   if move.has("name"):status=tr("正在施放  {0}").format([move.name])
 if status!="":tx(status,495,722,13,WARM,title)
 var bad:=[]
 if u.stun:bad.append(PLIGHTS.stun.slice(0,3)+[u.stun,-1])
 if u.fire:bad.append(PLIGHTS.burn.slice(0,3)+[u.fire,-1])
 var good:=[]
 for row in u.get("mutations",[]):
  var trait_row:Dictionary=rules.colony.mutations.rows[row]
  good.append([trait_row.icon,tr("{0} · 永久变异").format([trait_row.name]),trait_row.tip,0,2])
 plight_row(good,bad)
 rule(817,646,0,236)
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 var hit_gain:=delta_text(u.damage-d.damage,0)
 var mail:=delta_text(u.armor-d.armor)
 great(0,"atk:"+atk,tr("攻击"),str(roundi(u.damage)),hit_gain,u.damage>d.damage,attack_help(atk,
  part_rows(measure(d.damage),
  hit_gain,str(roundi(u.damage)),true,tr("波次成长"))))
 great(1,"arm:"+arm,tr("护甲"),measure(snappedf(u.armor,.1)),mail,u.armor>d.armor,armour_help(arm,u.armor,
  part_rows(measure(d.armor),mail,measure(snappedf(u.armor,.1)),true,tr("波次成长"))))
 ledger([[tr("射程"),measure(snappedf(u.range,.1)),"",true,{"t":tr("射程"),"lines":[tr("攻击的最远距离，米")]}],
  [tr("攻速"),written(d.rate,"s"),"",true,{"t":tr("攻速"),"lines":[tr("每 {0} 秒攻击一次").format([
   measure(d.rate)])]}],
  [tr("移速"),measure(snappedf(u.speed,.1)),"",true,{"t":tr("移速"),"lines":[tr("每秒移动的米数")]}],[tr("状态"),
   tr("沉睡") if u.asleep else tr("警戒"),"",
   true,{"t":tr("沉睡") if u.asleep else tr("警戒"),"lines":[tr("靠近或攻击会惊醒") if u.asleep else tr("正在活动")]}]])
