# Draw the hero portrait, vitals, combat bonuses and active effects.
extends "res://hero/figures.gd"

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
 hp_line(682,h.hp,a.hp,HP if share>.5 else (HP_MID if share>.25 else HP_LOW),tr("+{0}/秒").format([
  "%.1f"%state.unit.stat.regen]))
 rich("block",Rect2(495,682,310,16),func()->Dictionary:return {"title":tr("生命"),"lines":[tr("每秒恢复的生命")],
  "rows":f.regen.rows})
 hp_line(705,h.mp,a.mana,MANA,tr("+{0}/秒").format(["%.1f"%a.recovery]),true)
 rich("block",Rect2(495,705,310,16),func()->Dictionary:return {"title":tr("魔法"),
  "lines":[tr("施放技能消耗，每秒恢复 {0}").format(["%.1f"%a.recovery])]})
 tx(tr("经验"),495,733,11,DIM)
 var xp:=xp_span(h)
 draw_rect(Rect2(519,730,246,6),Color(0,0,0,.7))
 grad(Rect2(519,730,246*clampf(xp[0]/xp[1],0.,1.),6),XP[0],XP[1])
 rtx("%d / %d"%xp if lv<=rules.champion.xpTo.size() else tr("满级"),803,733,11,DIM,numbers)
 attributes(h)
 status_row()
 columns()
 hero_combat(k,f,a)

func hero_combat(k:int,f:Dictionary,a:Dictionary)->void:
 var d:Dictionary=rules.units[k]
 var atk:=kind_of(d.attack,ATTACKS)
 var arm:=kind_of(d.shield,ARMOURS)
 note_figure(0,"atk:"+atk,tr("攻击"),f.atk,func()->Dictionary:return {"title":tr("攻击 · {0}").format([ATTACKS[atk]]), \
  "lines":versus(atk)+on_hit(),"rows":f.atk.rows})
 var guard:float=state.unit.stat.armor
 var soft:float=(minf(guard,rules.soft.at)+maxf(guard-rules.soft.at,0.)*rules.soft.rate)*rules.armor_k
 note_figure(1,"arm:"+arm,tr("护甲"),f.arm,func()->Dictionary:return {"title":tr("护甲 · {0}").format([ARMOURS[arm]]),
  "lines":[tr("普通与溅射伤害减免 {0}%").format([roundi(soft/(1.+soft)*100.)])],"rows":f.arm.rows})
 var now:Dictionary=state.unit.stat
 var rows:=[cellof(tr("射程"),f.range,[tr("攻击的最远距离，米")]),cellof(tr("攻速"),f.rate,[tr("每 {0} 秒攻击一次").format([
  measure(snappedf(now.rate,.01))])]),
  cellof(tr("移速"),f.speed,[tr("上坡更慢")]),cellof(tr("视野"),f.sight,[tr("能看清的距离，米；夜晚和天气会缩短")])]
 if now.crit>0.:rows.append(cellof(tr("暴击"),f.crit,[tr("暴击造成 {0} 倍伤害").format([measure(snappedf(now.mul,.01))])]))
 if now.evade>0.:rows.append({"label":tr("闪避"),"value":"%d%%"%roundi(now.evade*100.),
  "tip":[tr("受到的普攻有 {0}% 几率落空").format([roundi(now.evade*100.)])]})
 var amp:float=now.damage/maxf(a.damage,.01)-1.
 if amp>.004:rows.append({"label":tr("增伤"),"value":"+%d%%"%roundi(amp*100.),"tip":[tr("普攻伤害的总加成，已计入上方的攻击")]})
 rows.append({"label":tr("击杀"),"value":str(int(state.unit.score)),"tip":[tr("本局击杀的敌人")]})
 var stock:Array=state.items.mats
 var gems:=0
 var names:=[]
 for i in range(3,12):
  gems+=int(stock[i])
  if stock[i]>0:names.append("%s ×%d"%[rules.stores.mats[i],stock[i]])
 rows.append({"label":tr("宝石"),"value":str(gems),"tip":[" · ".join(names) if gems>0 else tr("无")]})
 rows.append({"label":tr("材料"),"value":str(int(stock[0]+stock[1]+stock[2])),
  "tip":[tr("精铁 {0} · 铭刻石 {1} · 升品石 {2}").format(stock.slice(0,3))]})
 if k==Ids.unit("frost-knight"):
  var ghouls:int=state.roster[Ids.unit("ghoul")]
  if ghouls>0:rows.append({"label":tr("食尸鬼"),"value":"%d/6"%ghouls,"tip":[tr("当前作战的食尸鬼")]})
 var busy:Array=errand(state.unit)
 rows.append({"label":tr("状态"),"value":busy[0],"tip":[tr("{0}：{1}").format(busy)]})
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
    if key==0 and a.t==1 and g.slot==0:out.append(tr("近战溅射 · 普攻伤害的 {0}%").format([
     roundi(rules.stores.wave.splash*100.)]))
    else:
     sum+=a.v
     each.append("%s +%s"%[rules.stores.titles[i],measure(snappedf(a.v,.01))])
  if sum>0.:out.append_array([[tr("近战溅射"),tr("命中回血")][key]+" +"+measure(snappedf(sum,.01))]+each)
 return out

@onready var DOING:={"move":[tr("移动"),tr("走到目标点，路上不还手")],"assault":[tr("攻击移动"),tr("遇敌停下攻击")],"patrol":[tr("巡逻"),
 tr("在两点之间来回，遇敌开火")],
 "focus":[tr("攻击目标"),tr("只打指定的敌人")],"hold":[tr("保持位置"),tr("原地不动，只打射程内的敌人")],"stop":[tr("待命中"),tr("射程内自动开火")]}
func errand(u:Dictionary)->Array:
 if u.hold:return DOING.hold
 var row:Array=state.orders.line
 return DOING.get(row[0][0],DOING.stop) if not row.is_empty() else DOING.stop

func effect(key:String,name_text:String,about:String,kind:String,from:String,until:=-1,stacks:=1,cure:="")->Dictionary:
 var left:float=(until-state.step)*.05 if until>=0 else -1.
 var share:=1.
 if until>=0:
  if not spans.has(key) or spans[key][0]!=until:spans[key]=[until,maxf(left,.05)]
  share=clampf(left/spans[key][1],0.,1.)
 return {"key":key,"name":name_text,"about":about,"kind":kind,"from":from,"left":left,"share":share,"n":stacks,
  "cure":cure}

# What runs on the selected fighter now: auras first, then timed effects.
func effects()->Array:
 var out:=[]
 var h=state.leader
 var t:int=state.step
 var hero:=picked_hero()
 if hero:
  var kind:=Ids.hero_index(h.k)
  if kind==0 and h.learned[2]>0 or kind==2 and h.learned[3]>0:
   out.append(effect("aura",tr("光环"),tr("攻击间隔缩短"),"aura",tr("守夜光环或狂热战意")))
  if kind==3 and h.learned[3]>0:out.append(effect("deathaura",tr("死亡光环"),tr("移动速度提升并持续恢复生命；食尸鬼攻击更快"),"aura",tr("死亡光环")))
  if kind==1 and h.learned[2]>0:
   if h.gifts[2]!=null and rules.champion.kinds[1].talents[2].picks[int(h.gifts[2])].get("perk","")=="mendBoost":
    out.append(effect("mend",tr("修补光环"),tr("持续恢复生命"),"aura",tr("英雄技能修补光环（士兵要有天赋）")))
  var souls:Dictionary=rules.champion.summon.souls
  var n:=mini(int(h.soul/souls.per),int(souls.max))
  if kind==3 and n>0:out.append(effect("soulfire",tr("魂火"),
   tr("食尸鬼与冰霜巨龙每杀 {0} 只积 1 层，每层攻击与生命 +{1}%（最多 {2} 层）").format([int(souls.per),roundi(souls.step*100.),int(souls.max)]),
   "aura",tr("召唤食尸鬼"),-1,n))
  for row in [[1,"bulwark",tr("盾墙"),tr("受到的伤害降低")],[0,"unbowed",tr("不屈"),tr("不受伤害")],[2,"windwalk",
   tr("疾风步"),tr("隐身且大幅加速，下一次近战攻击必出重击并斩出气浪")],
   [3,"bladestorm",tr("剑刃风暴"),tr("无敌且高速旋转，持续绞杀周围僵尸")]]:
   if h.phase[row[0]]>t:out.append(effect(row[1],row[2],row[3],"buff",tr("英雄技能"),h.phase[row[0]]))
  if state.dragon!=null and state.dragon.until>t:out.append(effect("frostwyrm",tr("冰霜巨龙"),
   tr("冰霜巨龙翱翔战场，持续喷吐寒冰吐息冻结僵尸"),"buff",
   tr("英雄技能"),state.dragon.until))
 if state.haste>t:out.append(effect("haste",tr("嗜血极速"),tr("全军攻速提升，移速提升 {0}%").format([
  roundi((rules.stores.buff.hasteSpd-1.)*100.)]),
  "buff",tr("嗜血卷轴、疾速符文"),state.haste))
 if state.double>t:out.append(effect("dmg2x",tr("双倍伤害"),tr("全军攻击伤害翻倍（×2）"),"buff",tr("双倍伤害符文"),state.double))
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
 if e.left>=0.:words.append(tr("剩余 {0} 秒").format([measure(snappedf(e.left,.1))]))
 if e.n>1:words.append(tr("{0} 层").format([int(e.n)]))
 var d:={"title":e.name,"sub":" · ".join(words),"tone":EFFECT_TONES[e.kind],"lines":[e.about],"rows":[[tr("来源"),
  e.from]]}
 if e.cure!="":d.rows.append([tr("解除"),e.cure])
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
