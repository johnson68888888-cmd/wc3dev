# Skill descriptions, costs and cooldowns for the command card.
extends "res://hero/card.gd"

const KEYS=[KEY_Q,KEY_W,KEY_E,KEY_D,KEY_R]
# What each skill's damage is called. The field holds the number of a rank.
const HITS={"pierce":["dmg","每只伤害"],"flare":["dps","每秒伤害"],"dawn":["dmg","伤害"],"stomp":["dmg","伤害"],"cleave":["pct",
 "溅射"],
 "dash":["dmg","每只伤害"],"bladestorm":["dmg","每跳伤害"],"frostnova":["dmg","伤害"],"frostmourne":["dmg",
  "额外伤害"],"frostwyrm":["dmg","每次吐息"]}
var casting:=-1
# The open talent tier, the first click's choice, and when the mouse came to a slot or left the picker.
var tier_open:=-1
var tier_pick:=-1
var tier_over:=-1
var tier_stamp:=0

func skill_art(kind:int,j:int,box:Rect2,live:bool)->void:
 var tint:=Color.WHITE if live else Color(.38,.38,.38)
 if kind<2:tile("icons-skills-extra",4,4,kind*5+j,box,tint)
 elif kind==2:tile("swordmaster",4,2,j,box,tint)
 else:tile("icons-lich",3,3,2+j,box,tint)

func power_text(a:Dictionary)->String:
 var d:Dictionary=rules.stores.skill[a.k]
 var n:String=measure(snappedf(a.v*100.,.1))+"%" if d.get("pct",false) else measure(snappedf(a.v,.01))+d.get("unit","")
 return "%s：%s %s%s"%[rules.champion.spells[a.k].name,d.label,"+" if a.v>0. else "",n]

func skill_text(sp:Dictionary)->String:
 var s:String=sp.tip
 return s.trim_prefix("被动：").trim_suffix("。")

func cooling(h:Dictionary,j:int,lv:int)->float:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var bare:float=sp.ranks[lv-1].cd
 if h.learned[j]==0:return bare
 var part:float=h.full[j]*.05/maxf(.05,sp.ranks[int(h.learned[j])-1].cd)
 return snappedf(bare*part,.1)

# The numbers of one rank as rows, with talents and gems already in the damage.
func skill_rows(h:Dictionary,j:int,lv:int)->Array:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var key:String=sp.key.trim_prefix("core:")
 var v:Dictionary=sp.ranks[lv-1]
 var rows:=[]
 if HITS.has(key):
  var amount:float=v[HITS[key][0]]*h.amp[j]*(1.+(h.socket_bonus[j] if j!=4 else 0.))
  if key=="frostwyrm":amount+=h.stat.damage*.6
  rows.append([HITS[key][1],"%d%%"%roundi(amount*100.) if key=="cleave" else measure(snappedf(amount,.1))])
 if v.has("len"):rows.append(["距离",measure(v.len)+" 米"])
 if v.has("range"):rows.append(["施法距离",measure(v.range)+" 米"])
 if v.has("r"):rows.append(["范围",measure(snappedf(h.radius[j] if h.radius[j]>0. and lv==int(h.learned[j]) else v.r,
  .1))+" 米"])
 if v.has("dur"):rows.append(["持续",measure(v.dur)+" 秒"])
 if key=="raiseghoul":
  rows.append(["召唤数量",str(int(v.count))])
  rows.append(["霜爆",measure(v.burst)])
 if v.has("chance"):rows.append(["触发几率" if key=="frostmourne" else "暴击几率","%d%%"%roundi(v.chance*100.)])
 if v.has("hps"):rows.append(["每秒恢复",measure(v.hps)])
 if v.has("take"):rows.append(["减伤","%d%%"%roundi((1.-v.take)*100.)])
 if v.has("rate") and key!="frostwyrm":rows.append(["攻击间隔缩短","%d%%"%roundi((1.-v.rate)*100.)])
 if v.has("steal"):rows.append(["近战吸血","%d%%"%roundi(v.steal*100.)])
 if v.has("mul"):rows.append(["重击倍率" if key=="windwalk" else "暴击倍率加成",measure(v.mul)+" 倍"])
 return rows

func skill_tip(h:Dictionary,j:int)->Dictionary:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var n:int=h.learned[j]
 var facts:=["被动" if sp.passive else "主动","%d/%d 级"%[n,sp.learnAt.size()]]
 if not sp.passive:facts.append_array(["冷却 %s 秒"%measure(cooling(h,j,maxi(n,1))),"魔法 %d"%sp.mana])
 var d:={"title":sp.name,"sub":" · ".join(facts),"rows":skill_rows(h,j,maxi(n,1)),"rows_first":true,
  "lines":[skill_text(sp)],"foot":[]}
 if not sp.passive:d.key=key_text("skill%d"%j)
 if h.skill_bonus[j]!=0.:d.lines.append(["装备 "+power_text({"k":Ids.hero_index(h.k)*5+j,"v":h.skill_bonus[j]}),
  Color("#4f8cff")])
 if h.socket_bonus[j]>0.:
  d.lines.append(["宝石 %s %s"%["冷却 -" if j==4 else ("减伤 +" if sp.key.ends_with("bulwark") else "伤害 +"),
   pct(h.socket_bonus[j])],Color("#ff9d26")])
 if n==0:
  var need:int=sp.learnAt[0]
  d.need="英雄 %d 级自动领悟"%need if j==4 else ("" if h.points>0 and h.level>=need else ("需要英雄 %d 级"%need if h.level<need
   else "需要 1 点技能点"))
 elif not sp.passive:
  if h.mp<sp.mana:d.need="魔法不足"
  d.foot=["右键：自动施放（%s）· Shift+%s"%["已开启" if h.auto[j] else "已关闭",key_text("skill%d"%j)],sp.condition]
 return d

func learn_tip(h:Dictionary,j:int)->Dictionary:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var n:int=h.learned[j]
 var rows:=skill_rows(h,j,n+1)
 var d:={"title":("升级" if n>0 else "学习")+sp.name,"key":key_text("learn")+" + "+key_text("skill%d"%j),"rows":rows,
  "rows_first":true,"lines":[skill_text(sp)],
  "foot":["消耗 1 点技能点，当前有 %d 点"%h.points]}
 if n==0:
  d.sub=skill_tip(h,j).sub.replace("0/","1/")
  return d
 d.sub="%d → %d 级"%[n,n+1]
 var old:=skill_rows(h,j,n)
 for i in mini(rows.size(),old.size()):
  if old[i][1]!=rows[i][1]:rows[i]=[rows[i][0],"%s → %s"%[old[i][1],rows[i][1]],1]
 if not sp.passive:rows.append(["冷却","%s → %s 秒"%[measure(cooling(h,j,n)),measure(cooling(h,j,n+1))]])
 return d
