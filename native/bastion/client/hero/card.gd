# The hero's own panel: the F1 dock, bars, attributes, combat figures and running effects. Every bonus is shown beside
# the plain value, and its tooltip lists where it comes from.
extends "res://world/briefing.gd"
const BLUE=Color("#5b97ea")
const ATTRS=[["力量",Color("#b9573f")],["敏捷",Color("#69a64c")],["智力",Color("#4f7fc4")]]
const HP_MID=[Color("#e0a83a"),Color("#8a5a12")]
const HP_LOW=[Color("#e2452a"),Color("#78120a")]
const EFFECT_EDGES={"aura":GOLD,"buff":Color("#5f9c4a"),"debuff":Color("#b0473a")}
const EFFECT_TONES={"aura":LIGHT,"buff":UP,"debuff":EMBER}
const EFFECT_KINDS={"aura":"光环","buff":"增益","debuff":"减益"}
const DOINGS={"待命":"待命：射程内自动开火","移动":"移动：走到目标点，路上不还手","攻击移动":"攻击移动：遇敌停下攻击",
 "攻击目标":"攻击目标：只打指定的敌人","保持位置":"保持位置：原地不动，只打射程内的敌人","巡逻":"巡逻：在两点之间来回，遇敌开火"}
const GIVES=["每点 +%s 生命、+%s 生命恢复/秒","每点 +%s 护甲、+%s%% 攻速","每点 +%s 魔法、+%s 魔法恢复/秒"]
var state:Dictionary
var map_view
var rules:Dictionary
# Longest time seen left on each running effect, so its sweep knows the full length.
var spans:={}

func picked_hero()->bool:
 var h=game.s.get("leader")
 return h!=null and h.id!=0 and game.s.roster[h.k]>0

func split_words(s:String,width:=270.)->Array:
 var lines:=[]
 var row:=""
 for c in s:
  if body.get_string_size(row+c,HORIZONTAL_ALIGNMENT_LEFT,-1,13).x>width and c not in "，。、；：！？）％% ":
   var keep:=row.length()
   while keep>0 and (row[keep-1]+c).to_utf8_buffer().size()==2 and row[keep-1]!=" " and c!=" ":
    keep-=1
    c=row[keep]+c
   if keep==0:
    c=c.right(1)
    keep=row.length()
   row=row.left(keep)
   lines.append(row.strip_edges())
   row=""
  row+=c
 if not row.is_empty():lines.append(row.strip_edges())
 return lines

func xp_span(h:Dictionary)->Array:
 var xp:Array=rules.champion.xpTo
 var lv:int=h.level
 if lv>xp.size():return [1.,1.]
 var prev:float=xp[lv-2] if lv>=2 else 0.
 return [h.xp-prev,xp[lv-1]-prev]

func dock_tip(h:Dictionary)->Dictionary:
 var d:={"title":"%s · %d 级"%[rules.units[h.k].name,h.level],"key":key_text("hero")}
 if h.id==0:
  d.lines=["英雄已阵亡，前往英雄祭坛复活"]
  return d
 d.lines=["生命 %d / %d"%[ceili(h.hp),ceili(h.stat.hp)],"魔法 %d / %d"%[floori(h.mp),h.stat.mana]]
 if h.points>0:d.lines.append("可分配技能点 +%d（按住 O 再按技能键）"%h.points)
 d.lines.append("左键选中 · 双击跳转镜头")
 return d

func hero_tag()->void:
 var h=state.leader
 if h==null:return
 var box:=Rect2(10,50,143,56)
 var alive:bool=h.id!=0
 var chosen:=picked_hero()
 frame(box)
 if chosen or box.has_point(pointer) and alive:rim(box,WARM,2.)
 portrait(false,h.k,Rect2(14,54,48,48),alive)
 cap(key_text("hero"),15,55,9)
 draw_rect(Rect2(46,88,15,13),Color(0,0,0,.8))
 tx("%d"%h.level,53.5,94.5,11,INK,numbers,true)
 var hero:String=rules.units[h.k].name
 tx(hero if alive else "阵亡",68,68,13,TITLE if alive else EMBER,title)
 var share:float=h.hp/h.stat.hp
 gauge(Rect2(68,80,80,7),share,HP if share>.6 else (HP_MID if share>.3 else HP_LOW))
 gauge(Rect2(68,90,80,6),h.mp/maxf(h.stat.mana,1.),MANA)
 var xp:=xp_span(h)
 draw_rect(Rect2(68,99,80*clampf(xp[0]/xp[1],0.,1.),2),XP[0])
 rich("hero" if alive else "block",box,dock_tip.bind(h))
 if alive and h.points>0:
  var plus:=Rect2(40,54,22,14)
  draw_rect(plus,Color("#5a3413"))
  rim(plus,LIGHT)
  tx("+%d"%h.points,51,61,10,LIGHT,numbers,true)

# One number for a fighter: sustained damage, effective health and speed, with the web client's weights.
func power(a:Dictionary)->float:
 var armor:float=minf(a.armor,rules.soft.at)+maxf(a.armor-rules.soft.at,0.)*rules.soft.rate
 var dps:float=a.damage/a.rate*(1.+minf(a.crit,1.)*(a.mul-1.))*(1.+a.range*.02)
 var body_hp:float=a.hp*(1.+armor*rules.armor_k)/(1.-minf(a.evade,.9))
 return dps*8.+body_hp*.5+a.speed*20.

func pct(v:float)->String:
 return measure(snappedf(v*100.,.1))+"%"

# A figure as the panel writes it: "n" whole, "1" and "2" decimals, "s" seconds, "%" a share.
func written(v:float,how:String)->String:
 match how:
  "n":return str(roundi(v))
  "1":return measure(snappedf(v,.1))
  "s":return measure(snappedf(v,.01))+"s"
  "%":return "%d%%"%roundi(v*100.)
 return measure(snappedf(v,.01))

func change(v:float,how:String)->String:
 var s:=written(absf(v),how)
 for c in s:
  if c in "123456789":return ("-" if v<0. else "+")+s
 return ""

# The value now, the change from the plain hero, and one row per source.
func figures(base:float,parts:Array,now:float,how:String)->Dictionary:
 var rows:=[]
 var sum:=base
 for p in parts:
  sum+=p[1]
  var s:=change(p[1],how)
  if s!="":rows.append([p[0],s,1 if (p[1]>0.)!=(how=="s") else -1])
 var rest:=change(now-sum,how)
 if rest!="":rows.append(["光环与状态",rest,1 if (now>sum)!=(how=="s") else -1])
 if not rows.is_empty():rows=[["基础",written(base,how)]]+rows+[["当前",written(now,how)]]
 return {"value":written(base,how),"delta":change(now-base,how),"bad":(now<base)!=(how=="s"),"rows":rows}

func tech_label(k:int)->String:
 var d:Dictionary=rules.studies.subjects[k]
 var pick=state.tech.picked[k]
 return "%s %d 级"%[d.name,state.tech.levels[k]]+("" if pick==null else " · "+d.picks[int(pick)])

const OWN="装备、天赋与镶嵌"
func hero_figures(h:Dictionary)->Dictionary:
 var a:Dictionary=h.stat
 var p:Dictionary=h.plain
 var now:Dictionary=state.unit.stat
 var kind:=Ids.hero_index(h.k)
 var boost:Dictionary=state.bonus
 var out:={}
 var hit:float=a.damage*(boost.damage-1.)
 var parts:=[[OWN,a.damage-p.damage],[tech_label(0),hit]]
 if state.double>state.step:parts.append(["双倍伤害",(a.damage+hit)*(rules.stores.buff.dmg2xMul-1.)])
 out.atk=figures(p.damage,parts,now.damage,"n")
 out.arm=figures(p.armor,[[OWN,a.armor-p.armor]],now.armor,"1")
 parts=[[OWN,a.rate-p.rate],[tech_label(0),a.rate*(boost.rate-1.)]]
 if state.haste>state.step:parts.append(["嗜血极速",a.rate*boost.rate*(rules.stores.buff.hasteRate-1.)])
 out.rate=figures(p.rate,parts,now.rate,"s")
 parts=[[OWN,a.speed-p.speed]]
 if state.haste>state.step:parts.append(["嗜血极速",a.speed*(rules.stores.buff.hasteSpd-1.)])
 out.speed=figures(p.speed,parts,now.speed,"2")
 out.range=figures(p.range,[[OWN,a.range-p.range]],now.range,"1")
 var sight:float=rules.units[h.k].sight
 out.sight=figures(sight,[["夜晚与天气",sight*(state.sight-1.)]],sight*state.sight,"1")
 parts=[]
 var own:float=a.crit-p.crit
 for j in 4:
  var sp:Dictionary=rules.champion.spells[kind*5+j]
  if sp.passive and h.learned[j]>0 and sp.ranks[0].has("chance") and sp.key!="core:frostmourne":
   var c:float=sp.ranks[int(h.learned[j])-1].chance+h.skill_bonus[j]
   parts.append([sp.name,c])
   own-=c
 out.crit=figures(p.crit,[[OWN,own]]+parts,now.crit,"%")
 out.regen=figures(p.regen,[[OWN,a.regen-p.regen]],now.regen,"1")
 return out

func note_figure(row:int,key:String,label:String,f:Dictionary,make:Callable)->void:
 figure(row,key,label,f.value)
 if f.delta!="":tx(f.delta,902.+width_of(f.value,22,numbers),663.+33.*row,12,EMBER if f.bad else UP,numbers)
 rich("block",Rect2(830,648.+33.*row,225,29),make)

# Label, plain value and its change, two to a row, with the web client's columns.
func stat_grid(rows:Array,top:=719.)->void:
 rule(830,top,225)
 for i in rows.size():
  var r:Dictionary=rows[i]
  var x:=830.+118.*(i%2)
  var y:=top+15.+18.*floori(i/2.)
  var edge:=x+107.
  tx(r.label,x,y,12,DIM)
  if r.get("delta","")!="":
   rtx(r.delta,edge,y+1.,10,EMBER if r.bad else UP,numbers)
   edge-=width_of(r.delta,10,numbers)+3.
  rtx(r.value,edge,y,13,INK,numbers if r.value.unicode_at(0)<256 else body)
  rich("block",Rect2(x,y-9,110,18),func()->Dictionary:return {"title":r.label,"lines":r.get("tip",[]),"rows":r.get("rows",[])})

func attribute_tip(i:int,h:Dictionary)->Dictionary:
 var kind:Dictionary=rules.champion.kinds[Ids.hero_index(h.k)]
 var per:Dictionary=rules.champion.perPoint
 var main_one:bool=int(kind.primary)==i
 var up:=measure(kind.gain[i])
 var gained:float=kind.gain[i]*(h.level-1)
 var pair:Array=[[per.hp,per.regen],[per.armor,per.aspd*100.],[per.mana,per.manaRegen]][i]
 var rows:Array=[
  [["生命","+%d"%roundi(gained*per.hp),1],["生命恢复","+%s/秒"%measure(snappedf(gained*per.regen,.1)),1]],
  [["护甲","+"+measure(snappedf(gained*per.armor,.1)),1],["攻速","+%d%%"%roundi(gained*per.aspd*100.),1]],
  [["魔法","+%d"%roundi(gained*per.mana),1],["魔法恢复","+%s/秒"%measure(snappedf(gained*per.manaRegen,.1)),1]]][i]
 if main_one:rows.append(["攻击","+%d"%roundi(gained*per.dmg),1])
 var d:={"title":"%s %d"%[ATTRS[i][0],floori(h.attrs[i])],"sub":("主属性 · " if main_one else "")+"每级 +"+up,
  "lines":[GIVES[i]%[measure(pair[0]),measure(pair[1])]],"rows":rows}
 if main_one:d.lines.append("主属性：每点再 +%s 攻击"%measure(per.dmg))
 var xp:Array=rules.champion.xpTo
 if h.level<=xp.size():d.foot=["升到 %d 级还差 %d 经验"%[h.level+1,maxi(0,int(xp[h.level-1]-h.xp))]]
 return d

func attributes(h:Dictionary)->void:
 var kind:Dictionary=rules.champion.kinds[Ids.hero_index(h.k)]
 for i in 3:
  var x:=495.+104.5*i
  grad(Rect2(x,752,2,50),ATTRS[i][1],Color(ATTRS[i][1],.35))
  var main_one:bool=int(kind.primary)==i
  tx(ATTRS[i][0],x+10,760,12,DIM)
  if main_one:
   jewel(x+42,760,3.,Color("#9c8258"))
   tx("主属性",x+49,760,11,Color("#c9a86c"))
  var amount:=str(floori(h.attrs[i]))
  tx(amount,x+10,783,25,Color("#e9d3a4") if main_one else INK,numbers)
  tx("+%s/级"%measure(kind.gain[i]),x+15+width_of(amount,25,numbers),789,10,FAINT)
  rich("block",Rect2(x,752,98,50),attribute_tip.bind(i,h))

func portrait_tip(h:Dictionary)->Dictionary:
 var d:={"title":rules.units[h.k].name,"lines":["等级 %d"%h.level]}
 if h.points>0:d.lines.append("%d 点技能点未分配"%h.points)
 d.lines.append("点击：镜头移到这里")
 return d

func power_tip()->Dictionary:
 return {"title":"战力","lines":["持续输出（含暴击、射程）、有效生命（含护甲、闪避）与移速的综合评分","英雄另计已学技能等级与装备特效"]}

func hero_info()->void:
 var h=state.leader
 var a=h.stat
 var k:int=h.k
 var lv:int=h.level
 var f:=hero_figures(h)
 big_portrait(false,k,str(lv))
 live_portrait(k,Rect2(341,650,140,140))
 rank_disc(411,790,str(lv))
 rich("hero",Rect2(341,650,140,140),portrait_tip.bind(h))
 if h.points>0:
  var plus:=Rect2(449,769,28,18)
  draw_rect(plus,Color("#0b0a09eb"))
  rim(plus,GOLD)
  tx("+%d"%h.points,plus.get_center().x,plus.get_center().y,12,LIGHT,numbers,true)
 power_line(h.power,820.)
 rich("block",Rect2(361,811,100,19),power_tip)
 heading(rules.units[k].name)
 var share:float=h.hp/maxf(a.hp,1.)
 hp_line(682,h.hp,a.hp,HP if share>.5 else (HP_MID if share>.25 else HP_LOW),"+%.1f/秒"%state.unit.stat.regen)
 rich("block",Rect2(495,682,310,16),func()->Dictionary:return {"title":"生命","lines":["每秒恢复的生命"],"rows":f.regen.rows})
 hp_line(705,h.mp,a.mana,MANA,"+%.1f/秒"%a.recovery)
 rich("block",Rect2(495,705,310,16),func()->Dictionary:return {"title":"魔法","lines":["施放技能消耗，每秒恢复 %.1f"%a.recovery]})
 tx("经验",495,733,11,DIM)
 var xp:=xp_span(h)
 draw_rect(Rect2(519,730,246,6),Color(0,0,0,.7))
 grad(Rect2(519,730,246*clampf(xp[0]/xp[1],0.,1.),6),XP[0],XP[1])
 rtx("%d / %d"%xp if lv<=rules.champion.xpTo.size() else "满级",803,733,11,DIM,numbers)
 attributes(h)
 status_row()
 columns()
 var d:Dictionary=rules.units[k]
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 note_figure(0,"atk:"+atk,"攻击",f.atk,func()->Dictionary:return {"title":"攻击 · "+ATTACKS[atk],"lines":versus(atk)+on_hit(),"rows":f.atk.rows})
 var guard:float=state.unit.stat.armor
 var soft:float=(minf(guard,rules.soft.at)+maxf(guard-rules.soft.at,0.)*rules.soft.rate)*rules.armor_k
 note_figure(1,"arm:"+arm,"护甲",f.arm,func()->Dictionary:return {"title":"护甲 · "+ARMOURS[arm],
  "lines":["普通与溅射伤害减免 %d%%"%roundi(soft/(1.+soft)*100.)],"rows":f.arm.rows})
 var now:Dictionary=state.unit.stat
 var rows:=[cellof("射程",f.range,["攻击的最远距离，米"]),cellof("攻速",f.rate,["每 %s 秒攻击一次"%measure(snappedf(now.rate,.01))]),
  cellof("移速",f.speed,["上坡更慢"]),cellof("视野",f.sight,["能看清的距离，米；夜晚和天气会缩短"])]
 if now.crit>0.:rows.append(cellof("暴击",f.crit,["暴击造成 %s 倍伤害"%measure(snappedf(now.mul,.01))]))
 if now.evade>0.:rows.append({"label":"闪避","value":"%d%%"%roundi(now.evade*100.),"tip":["受到的普攻有 %d%% 几率落空"%roundi(now.evade*100.)]})
 var amp:float=now.damage/maxf(a.damage,.01)-1.
 if amp>.004:rows.append({"label":"增伤","value":"+%d%%"%roundi(amp*100.),"tip":["普攻伤害的总加成，已计入上方的攻击"]})
 rows.append({"label":"击杀","value":str(int(state.unit.score)),"tip":["本局击杀的敌人"]})
 var stock:Array=state.items.mats
 var gems:=0
 var names:=[]
 for i in range(3,12):
  gems+=int(stock[i])
  if stock[i]>0:names.append("%s ×%d"%[rules.stores.mats[i],stock[i]])
 rows.append({"label":"宝石","value":str(gems),"tip":[" · ".join(names) if gems>0 else "无"]})
 rows.append({"label":"材料","value":str(int(stock[0]+stock[1]+stock[2])),"tip":["精铁 %d · 铭刻石 %d · 升品石 %d"%stock.slice(0,3)]})
 if k==Ids.unit("frost-knight"):
  var ghouls:int=state.roster[Ids.unit("ghoul")]
  if ghouls>0:rows.append({"label":"食尸鬼","value":"%d/6"%ghouls,"tip":["当前作战的食尸鬼"]})
 var busy:=errand(state.unit)
 rows.append({"label":"状态","value":busy,"tip":[DOINGS.get(busy,busy)]})
 stat_grid(rows)

func cellof(label:String,f:Dictionary,tip_lines:Array)->Dictionary:
 return {"label":label,"value":f.value,"delta":f.delta,"bad":f.bad,"rows":f.rows,"tip":tip_lines}

func versus(atk:String)->Array:
 var row:Array=rules.matrix[ATTACKS.keys().find(atk)]
 var words:=[]
 for i in 5:words.append("%s ×%s"%[ARMOURS.values()[i],measure(row[i])])
 return [" · ".join(words.slice(0,3))," · ".join(words.slice(3))]

# What a blow does besides its damage, summed over the worn gear.
func on_hit()->Array:
 var out:=[]
 for key in 2:
  var sum:=0.
  var each:=[]
  for i in 6:
   var g=state.items.slots[i]
   if g==null:continue
   for a in g.aff:
    if int(a.k)!=key:continue
    if key==0 and a.t==1 and g.slot==0:out.append("近战溅射 · 普攻伤害的 %d%%"%roundi(rules.stores.wave.splash*100.))
    else:
     sum+=a.v
     each.append("%s +%s"%[rules.stores.titles[i],measure(snappedf(a.v,.01))])
  if sum>0.:out.append_array([["近战溅射","命中回血"][key]+" +"+measure(snappedf(sum,.01))]+each)
 return out

func errand(u:Dictionary)->String:
 if u.hold:return "保持位置"
 var row:Array=state.orders.line
 return {"move":"移动","assault":"攻击移动","patrol":"巡逻","focus":"攻击目标"}.get(row[0][0],"待命") if not row.is_empty() else "待命"

func effect(key:String,name_text:String,about:String,kind:String,from:String,until:=-1,stacks:=1,cure:="")->Dictionary:
 var left:float=(until-state.step)*.05 if until>=0 else -1.
 var share:=1.
 if until>=0:
  if not spans.has(key) or spans[key][0]!=until:spans[key]=[until,maxf(left,.05)]
  share=clampf(left/spans[key][1],0.,1.)
 return {"key":key,"name":name_text,"about":about,"kind":kind,"from":from,"left":left,"share":share,"n":stacks,"cure":cure}

# What runs on the selected fighter now: auras first, then timed effects.
func effects()->Array:
 var out:=[]
 var h=state.leader
 var t:int=state.step
 var hero:=picked_hero()
 if hero:
  var kind:=Ids.hero_index(h.k)
  if kind==0 and h.learned[2]>0 or kind==2 and h.learned[3]>0:
   out.append(effect("aura","光环","攻击间隔缩短","aura","守夜光环或狂热战意"))
  if kind==3 and h.learned[3]>0:out.append(effect("deathaura","死亡光环","移动速度提升并持续恢复生命；食尸鬼攻击更快","aura","死亡光环"))
  if kind==1 and h.learned[2]>0:
   if h.gifts[2]!=null and rules.champion.kinds[1].talents[2].picks[int(h.gifts[2])].get("perk","")=="mendBoost":
    out.append(effect("mend","修补光环","持续恢复生命","aura","英雄技能修补光环（士兵要有天赋）"))
  var souls:Dictionary=rules.champion.summon.souls
  var n:=mini(int(h.soul/souls.per),int(souls.max))
  if kind==3 and n>0:out.append(effect("soulfire","魂火","食尸鬼与冰霜巨龙每杀 %d 只积 1 层，每层攻击与生命 +%d%%（最多 %d 层）"%[souls.per,roundi(souls.step*100.),souls.max],
   "aura","召唤食尸鬼",-1,n))
  for row in [[1,"bulwark","盾墙","受到的伤害降低"],[0,"unbowed","不屈","不受伤害"],[2,"windwalk","疾风步","隐身且大幅加速，下一次近战攻击必出重击并斩出气浪"],
   [3,"bladestorm","剑刃风暴","无敌且高速旋转，持续绞杀周围僵尸"]]:
   if h.phase[row[0]]>t:out.append(effect(row[1],row[2],row[3],"buff","英雄技能",h.phase[row[0]]))
  if state.dragon!=null and state.dragon.until>t:out.append(effect("frostwyrm","冰霜巨龙","冰霜巨龙翱翔战场，持续喷吐寒冰吐息冻结僵尸","buff","英雄技能",state.dragon.until))
 if state.haste>t:out.append(effect("haste","嗜血极速","全军攻速提升，移速提升 %d%%"%roundi((rules.stores.buff.hasteSpd-1.)*100.),"buff","嗜血卷轴、疾速符文",state.haste))
 if state.double>t:out.append(effect("dmg2x","双倍伤害","全军攻击伤害翻倍（×2）","buff","双倍伤害符文",state.double))
 return out

func effect_icon(key:String,box:Rect2)->void:
 match key:
  "haste":tile("swordmaster",4,2,7,box)
  "dmg2x":tile("icons-combat",4,4,4,box)
  "aura":tile("icons-skills-extra",4,4,2,box)
  "mend":tile("icons-skills-extra",4,4,7,box)
  "bulwark":tile("icons-skills-extra",4,4,6,box)
  "unbowed":tile("icons-skills-extra",4,4,9,box)
  "windwalk":tile("swordmaster",4,2,0,box)
  "bladestorm":tile("swordmaster",4,2,4,box)
  "soulfire":tile("icons-lich",3,3,3,box)
  "deathaura":tile("icons-lich",3,3,5,box)
  "frostwyrm":tile("icons-lich",3,3,6,box)

func effect_tip(e:Dictionary)->Dictionary:
 var words:=[EFFECT_KINDS[e.kind]]
 if e.left>=0.:words.append("剩余 %s 秒"%measure(snappedf(e.left,.1)))
 if e.n>1:words.append("%d 层"%e.n)
 var d:={"title":e.name,"sub":" · ".join(words),"tone":EFFECT_TONES[e.kind],"lines":[e.about],"rows":[["来源",e.from]]}
 if e.cure!="":d.rows.append(["解除",e.cure])
 return d

func status_row()->void:
 var x:=495.
 for e in effects():
  var box:=Rect2(x,856.5,23.5,23.5)
  effect_icon(e.key,box)
  sweep(box,1.-e.share)
  rim(box,EFFECT_EDGES[e.kind],1.7)
  if e.left>=0.:
   draw_rect(Rect2(x+2,box.end.y-9,19.5,7.3),Color(0,0,0,.72))
   tx("%ds"%ceili(e.left),box.get_center().x,box.end.y-5.5,8,INK,numbers,true)
  if e.n>1:
   draw_rect(Rect2(box.end.x-9,box.position.y-3,12,11),Color("#8d2018"))
   tx(str(e.n),box.end.x-3,box.position.y+2.5,9,INK,numbers,true)
  rich("block",box,effect_tip.bind(e))
  x+=27.7
