# Combat figures and status rows for individual troops.
extends "res://console/dock.gd"

const DOING={"move":["移动","走到目标点，路上不还手"],"assault":["攻击移动","遇敌停下攻击"],"patrol":["巡逻","在两点之间来回，遇敌开火"],
 "focus":["攻击目标","只打指定的敌人"],"hold":["保持位置","原地不动，只打射程内的敌人"],"stop":["待命","射程内自动开火"]}
# Icon, name, what it does, whether it helps. Spells of the hero come from the champion's table.
const PLIGHTS={"haste":[["swordmaster",4,2,7],"嗜血极速","全军攻速与移速提升",1],"double":[["icons-combat",4,4,4],"双倍伤害",
 "全军攻击伤害翻倍（×2）",1],
 "sunder":[["icons-stones-status",4,4,9],"破甲","护甲降低",-1],"weak":[["icons-stones-status",4,4,8],"撕咬","护甲降低",-1],
 "stun":[["icons-stones-status",4,4,5],"眩晕","无法移动和攻击",-1],"chill":[["icons-stones-status",4,4,6],"减速","移动速度降低",-1],
 "burn":[["icons-stones-status",4,4,7],"燃烧","持续受到伤害",-1],"rest":[["icons-stones-status",4,4,1],"营地休整",
  "在己方火光建筑、水井或指挥中心旁恢复生命，附近没有敌人时有效",1],
 "fire":[["icons-stones-status",4,4,7],"着火","持续损失生命，水井可以扑灭",-1],"mending":[["icons-stones-status",4,4,2],"修理中",
  "正在恢复生命",1]}
var active_kind:=-1
var roll_row:=0

func life_ink(t:float)->Array:
 return HP if t>.5 else ([WARM,WARM.darkened(.5)] if t>.25 else FOE)

func hp_row(now:float,most:float,regen:float,help:Dictionary={},pair:=[])->void:
 var t:=now/maxf(most,1.)
 hp_line(681,now,most,life_ink(t) if pair.is_empty() else pair,"+%s/秒"%measure(snappedf(regen,.1)) if regen>0. else "")
 if not help.is_empty():note("block",Rect2(495,679,308,20),[help])

func delta_text(d:float,digits:=1,unit:="")->String:
 if absf(d)<.5*pow(.1,digits):return ""
 return ("+" if d>0. else "-")+measure(snappedf(absf(d),pow(.1,digits)))+unit

func part_rows(base:String,change:String,now:String,better:bool,from:="科技、军衔与增益")->Array:
 if change=="":return []
 return [["基础",base],[from,change,UP if better else EMBER],["当前",now]]

# A great figure: value, what was added, and the tip that says why.
func great(row:int,key:String,label:String,value:String,change:String,better:bool,help:Dictionary)->void:
 figure(row,key,label,value)
 var plain:=value.unicode_at(0)>255
 if change!="":tx(change,902+width_of(value,17 if plain else 22,title if plain else numbers),662.+33.*row,11,
  UP if better else EMBER,numbers)
 note("block",Rect2(830,648.+33.*row,225,29),[help])

# Rows of [label, value, change, better, help].
func ledger(rows:Array,top:=719.)->void:
 rule(830,top,225)
 for i in rows.size():
  var r:Array=rows[i]
  var x:=830.+118.*(i%2)
  var y:=top+15.+18.*floori(i/2.)
  tx(r[0],x,y,11,DIM)
  var words:=str(r[1])
  var end:=x+107.
  if r.size()>2 and r[2]!="":
   rtx(r[2],end,y+1,9,UP if r[3] else EMBER,numbers)
   end-=width_of(r[2],9,numbers)+3.
  var latin:=words.unicode_at(0)<256
  rtx(words,end,y,12,INK,numbers if latin else title)
  if r.size()>4:note("block",Rect2(x,y-9,108,18),[r[4]])

func attack_help(atk:String,rows:=[])->Dictionary:
 return {"t":"攻击 · "+ATTACKS[atk],"lines":versus(atk),"rows":rows}

func armour_help(arm:String,value:float,rows:=[])->Dictionary:
 var worth:float=minf(value,rules.soft.at)+maxf(value-rules.soft.at,0.)*rules.soft.rate
 var cut:float=1.-1./(1.+worth*rules.armor_k)
 return {"t":"护甲 · "+ARMOURS[arm],"lines":["普通与溅射伤害减免 %d%%"%roundi(cut*100.) if value>0. else "没有数值护甲"],"rows":rows}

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
 var rows:=[add.call("射程","攻击的最远距离，米","range",1),add.call("攻速","每 %s 秒攻击一次"%measure(a.rate),"rate",2,"s",true),
  add.call("移速","每秒移动的米数，上坡更慢","speed",1)]
 var sight:float=d.sight*state.sight
 rows.append(["视野",measure(snappedf(sight,.1)),delta_text(sight-d.sight),sight>d.sight,
  {"t":"视野","lines":["能看清的距离，米；夜晚和天气会缩短"],
  "rows":part_rows(measure(d.sight),delta_text(sight-d.sight),measure(snappedf(sight,.1)),false,"夜晚与天气")}])
 if a.crit>0.:rows.append(add.call("暴击","暴击造成 %s 倍伤害"%measure(a.mul),"crit",0,"%",false,100.))
 if a.evade>0.:rows.append(add.call("闪避","受到的普攻有 %d%% 几率落空"%roundi(a.evade*100.),"evade",0,"%",false,100.))
 rows.append(kill_row(u.score,rank_title(u)))
 return rows

func kill_row(score:float,rank:String)->Array:
 var lines:=[]
 if rank!="":lines.append("军衔 "+rank)
 for r in rules.studies.ranks:
  if r.kills>score:
   lines.append("再击杀 %d 名升为%s"%[r.kills-score,r.name])
   break
 return ["击杀",str(int(score)),"",true,{"t":"击杀","lines":lines}]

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
 note("locate",Rect2(341,650,140,140),[{"t":d.name,"foot":"点击定位"}])
 heading(d.name,rank_title(u))
 var hp_gain:float=u.max-b.hp
 var life:={"t":"生命","rows":part_rows(measure(b.hp),delta_text(hp_gain,0),measure(u.max),hp_gain>0.)}
 if a.regen+u.rest>0.:life.lines=["每秒恢复 %s"%measure(snappedf(a.regen+u.rest,.1))]
 hp_row(u.hp,u.max,a.regen+u.rest,life)
 var worth:=power(a)
 power_line(worth)
 note("block",Rect2(341,802,140,20),[{"t":"战力 %d"%roundi(worth),"lines":["持续输出（含暴击、射程）、有效生命（含护甲、闪避）与移速的综合评分"]}])
 plights(u)
 rule(817,646,0,236)
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 var hit_gain:=delta_text(a.damage-b.damage,0)
 great(0,"atk:"+atk,"攻击",str(roundi(a.damage)),hit_gain,a.damage>b.damage,attack_help(atk,part_rows(measure(b.damage),
  hit_gain,str(roundi(a.damage)),a.damage>b.damage)))
 var mail:=delta_text(a.armor-b.armor)
 great(1,"arm:"+arm,"护甲",measure(snappedf(a.armor,.1)),mail,a.armor>b.armor,armour_help(arm,a.armor,
  part_rows(measure(b.armor),mail,measure(snappedf(a.armor,.1)),a.armor>b.armor)))
 var rows:=fighter_rows(u,d)
 var order:Array=DOING[doing(u)]
 rows.append(["状态",order[0],"",true,{"t":order[0],"lines":[order[1]]}])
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
   good.append([int(p[0]),sp.name,"英雄光环范围内生效",0,2])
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
   help.rows=[["剩余","%.1f 秒"%(p[3]*.05)]]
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
 var men:="%d 野外 · %d 驻守"%[out,inside] if inside>0 else ("%d 名可用"%out if out>0 else "暂无士兵")
 dock_row(0,"all",key_of("all"),"allsol","全选士兵",men,out>0,DIM)
 if state.company.wave:
  var last:bool=not state.endless and state.wave>=state.waveLimit
  var gone:float=1.-clampf(state.next/(20.*(rules.first if state.wave==0 else rules.gap)),0.,1.)
  dock_row(1,"skip",key_of("skip"),"callWave","提前来袭","终波已至" if last else clock_text(state.next+19)+" 后到达",
   state.company.canSkip,DIM,-1. if last else gone,
   {"t":"提前来袭","key":key_of("skip"),"lines":["下一波尸潮立即进攻" if state.company.canSkip else "上一波还在进场，稍后再叫"]})
 else:dock_row(1,"alert",key_of("home"),"keep","指挥中心","镜头回到基地",true,DIM)
 var bill:Array=state.console.bill
 var words:="建筑完好" if bill[3]==0 else ("正在修理" if bill[0]==0 else "%d 处 · %d 金 %d 木"%bill.slice(0,3))
 dock_row(2,"mend_all",key_of("repair"),"repair","全部修理",words,bill[0]>0,EMBER if bill_poor() else DIM,-1.,bill_note())
