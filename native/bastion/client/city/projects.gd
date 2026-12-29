# Project forecasts, prices, effects and requirements for the technology tree.
extends "res://hero/spells.gd"

var academy:=false
var topic:=0
var school:={}
var queried:=-1
# The chosen node of the tree, and the topic it was chosen under: another topic from outside clears it.
var study_id:=""
var study_topic:=-1
var study_city:=false
var study_go:={}
# Above 99 the picture comes from the combat sheet.
const TECH_ICON=[100,105,108,1,4,5,2,3,6,7,8,9]

func project_for(k:int)->int:
 for i in range(12,19):
  if int(rules.studies.subjects[i].place)==k:return i
 return -1

func plan_for(k:int,tier:int)->Dictionary:
 return rules.buildings[k] if tier==0 else rules.designs[k][tier-1]

func study_job(k:int)->Dictionary:
 for item in state.tech.jobs:
  if item.topic==k:return item
 return {}

func remaining(j:Dictionary)->String:
 return "%d 秒"%ceili((j.end-state.step)/20.)

# One node of the tree: what it is called, what it does, its price and why it cannot start yet.
func quote(id:String,name_text:String,art:Array,source:int,effect:String)->Dictionary:
 return {"id":id,"name":name_text,"art":art,"source":source,"effect":effect,"cost":[],"seconds":0,"done":false,
  "lost":false,"job":{},"need":"","topic":-1}

func study_reason(k:int)->String:
 var why:String=school.entries[k].reason
 match why:
  "需要先建造":return "需"+rules.buildings[rules.studies.subjects[k].place].name
  "请先完成城防扩建":return "需要要塞"
  "需要建成兵营":return "需要兵营"
 return why

func price_of(k:int,step:int)->Array:
 var fees:Array=rules.studies.subjects[k].fees
 if step<=fees.size():return fees[step-1]
 if step==int(state.tech.levels[k])+1 and school.entries[k].price!=null:return school.entries[k].price
 var o:Dictionary=rules.studies.refine
 var many:=minf(o.top,1.+o.rise*(step-fees.size()))
 var base:Array=fees.back()
 return [roundi(base[0]*many),roundi(base[1]*many),o.seconds]

func settle(n:Dictionary,k:int,step:int,before:String,side:=-1)->Dictionary:
 var now:int=state.tech.levels[k]
 var chosen=state.tech.picked[k] if k<3 else null
 var price:=price_of(k,step)
 n.topic=k
 n.cost=[price[0],price[1]]
 n.seconds=price[2]
 n.lost=side>=0 and chosen!=null and int(chosen)!=side
 n.done=now>=step and not n.lost
 var job:=study_job(k)
 if now+1==step and not job.is_empty() and (side<0 or job.pick!=null and int(job.pick)==side):n.job=job
 if now+1<step:n.need="需"+before
 elif now+1==step:n.need=study_reason(k)
 return n

func study_effect(k:int,step:int,side:=-1)->String:
 var b:Dictionary=rules.studies.bonus
 var lv:=mini(step,3)
 var one:=2 if step>=3 and side==1 else lv
 var two:=2 if step>=3 and side==0 else lv
 match k:
  0:return "全军与防御塔伤害 +%s%s"%[pct(b.weaponDmg[one]),"，攻速 +"+pct(b.speed) if side==1 else ""]
  1:return "士兵护甲 +%d，生命 +%s"%[b.armorAdd[one],pct(b.armorHp[two])]
 return "建筑生命 +%s，防御塔射程 +%d 米"%[pct(b.fortHp[one]),b.fortRange[two]]

func refine_gain(n:int)->String:
 return pct(rules.studies.refine.gain*pow(n,rules.studies.refine.fade)) if n>0 else "0%"

func track_nodes(k:int)->Array:
 var d:Dictionary=rules.studies.subjects[k]
 var art:Array=[["items-basic",4,4,0],["items-basic",4,4,1],["portraits-buildings",7,3,4]][k]
 var out:=[]
 for step in [1,2]:out.append(settle(quote("%d_%d"%[k,step],"%s %d"%[d.name,step],art,d.place,study_effect(k,step)),k,
  step,"%s %d"%[d.name,step-1]))
 for side in 2:
  var picture:=["studies",4,4,[12,10,14][k]+side]
  out.append(settle(quote("%d_3_%d"%[k,side],d.picks[side],picture,d.place,study_effect(k,3,
   side)+"。与「%s」互斥"%d.picks[1-side]),k,3,d.name+" 2",side))
 var top:=maxi(3,state.tech.levels[k])+1
 var words:String=["全军与防御塔伤害再 +%s","士兵生命再 +%s","建筑生命再 +%s"][k]%refine_gain(top-3)
 out.append(settle(quote("%d_+"%k,"精研 %d"%(top-3),art,d.place,words+"（现 +%s）。可以一直精研，越往后越贵、加成越少"%refine_gain(top-4)),k,
  top,"%s %d"%[d.name,top-1]))
 return out

func doctrine_node(k:int)->Dictionary:
 var d:Dictionary=rules.studies.subjects[k]
 return settle(quote("%d_1"%k,d.name,["studies",4,4,TECH_ICON[k]],d.place,d.detail),k,1,"")

func place_art(place:int)->Array:return portrait_art(true,place)

func project_node(k:int,step:int)->Dictionary:
 var d:Dictionary=rules.studies.subjects[k]
 var place:int=d.place
 var plan:Dictionary=rules.designs[place][step-1]
 var key:String=rules.buildings[place].key.trim_prefix("core:")
 var kind:String=rules.buildings[place].name
 var name_text:="%s %d"%[kind,step+1]
 var art:=place_art(place)
 match key:
  "cc":
   name_text=["要塞","堡垒"][step-1]
   art=["keeps",2,1,step-1]
  "house":
   name_text=plan.name
   art=["masonry",2,1,0]
  "catapult":
   name_text="燃烧投石"
   art=["masonry",2,1,1]
 var parts:=[]
 if key=="saw":parts.append("采集半径 %s 米，最多 %d 棵树，每 %d 秒上限 +%d 木"%[measure(plan.saw[0]),plan.saw[1],rules.income,
  plan.saw[3]])
 var eco:=[]
 if plan.income[0]>0:eco.append("+%d 金"%plan.income[0])
 if plan.income[1]>0:eco.append("+%d 木"%plan.income[1])
 if plan.pop>0:eco.append("+%d 人口"%plan.pop)
 if not eco.is_empty():parts.append("每 %d 秒 %s"%[rules.income," ".join(eco)])
 if plan.range>0:parts.append("射程 %s%s，伤害 %d%s%s，每 %s 秒攻击一次"%[measure(plan.min)+"–" if plan.min>0 else "",
  measure(plan.range),plan.damage,
  " ×%d 目标"%plan.multi if plan.multi>1 else "","，溅射 %s 米"%measure(plan.splash) if plan.splash>0 else "",measure(
   plan.rate)])
 parts.append("血量 %d"%plan.hp)
 if key=="house":parts.append("石质防火，攻破时涌出两只行尸")
 if key=="catapult":parts.append("落点留下半径 %d 米的地火，持续 %d 秒"%[rules.studies.stone.radius,rules.studies.stone.duration])
 var words:="，".join(parts)
 words+="，驻军 %d%s"%[plan.garrison,"，解锁迫击炮手" if step==1 else ""] if key=="cc" else "。现有和新建的同类建筑同步升级"
 return settle(quote("%d_%d"%[k,step],name_text,art,place,words),k,step,"要塞" if key=="cc" else "%s %d"%[kind,step])

func has_barracks()->bool:
 return state.sites.any(func(b):return b.own and b.k==Ids.site("barracks") and b.progress>=1.)

func legion()->Dictionary:
 var o=state.tech.get("legion")
 return {"points":0,"track":[0,0]} if o==null else o

func legion_node(track:int,step:int)->Dictionary:
 var d:Dictionary=rules.stores.legion
 var name_text:String=["伤害","攻速"][track]
 var now:int=legion().track[track]
 var n:=quote("L%d_%d"%[track,step],"%s %d"%[name_text,step],["icons-combat",4,4,[0,13][track]],Ids.site("barracks"),
  "士兵和防御塔%s +%s，消耗 %d 点锻造值"%[name_text,pct([d.dmg,d.speed][track]*step),d.costs[step-1]])
 n.done=step<=now
 if not has_barracks():n.need="需兵营"
 elif step>now+1:n.need="需%s %d"%[name_text,step-1]
 elif legion().points<d.costs[step-1]:n.need="军团锻造值不足"
 return n

func node_state(n:Dictionary)->String:
 if n.done:return "已研发"
 if n.lost:return "已选另一专精"
 if not n.job.is_empty():return "研发中 %d%%"%floori(100.*(state.step-n.job.begin)/(n.job.end-n.job.begin))
 return n.need

func node_look(n:Dictionary)->String:
 if n.done:return "done"
 if n.lost:return "lost"
 if not n.job.is_empty():return "working"
 if n.need=="":return "ready"
 return "poor" if n.need=="资源不足" else "locked"

# Places on the page follow the web's own numbers, measured on a picture 1600 wide and 844 tall.
func px(x:float)->float:return x*wide/1600.
func py(y:float)->float:return y*tall/844.
