# Shared animation, travel, contact and release times in seconds. Echoes are offsets from primary contact.
extends RefCounted
const Flight=preload("res://skills/flight/score.gd")
static var timing:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://skills/casts.json"))
static var ROWS:Dictionary=timing.casts
static var aura_data:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://skills/auras.json"))
static var AURAS:Dictionary=aura_data.fields
static var RELEASE:float=timing.release
static var RUN:float=timing.run
static var DASH_JUMP:float=timing.jump
static var AIR:float=timing.air
static var FEET:Array=timing.feet
const CONTACT=Vector4(-2.841,-.904,-.28,1.561)
const SWING=Vector2(-.051,.031)
const SWEEPS=[Vector2(.0,.0),Vector2(.28,.45),Vector2(.63,-.1),Vector2(1.,.38)]

static func section(id:String)->Dictionary:
 if id=="auras":return AURAS
 if id=="wings":return Flight.rows
 var rows:={}
 for key in ROWS:
  if ROWS[key].get("section","casts")==id:rows[key]=ROWS[key]
 return rows

static func tab(key:String)->String:
 if key in AURAS:return "auras"
 if key in Flight.rows:return "wings"
 return ROWS[key].get("section","casts")

static func page()->Dictionary:
 var groups:=[shelf("战技",section("casts"),"casts"),shelf("光环",AURAS,"auras",aura_data.preview.life)]
 groups.append(shelf("幻翼",Flight.rows,"wings",Flight.life))
 groups.append(shelf("绝技",section("arts"),"arts"))
 groups.append(shelf("召唤",section("summons"),"summons"))
 return {"name":"技能仓库","side":"演示","id":"skills","groups":groups}

static func shelf(title:String,rows:Dictionary,id:String,duration:=.0)->Dictionary:
 var items:=[]
 for key in rows:
  items.append({"name":rows[key].name,"effect":key,"duration":rows[key].get("life",duration)})
 return {"name":title,"id":id,"items":items}

static func opening(groups:Array,args:PackedStringArray)->int:
 for i in range(1,groups.size()):
  if args.has(groups[i].id):return i
 return 0

static func preview(key:String)->Dictionary:
 if key in AURAS:return AURAS[key].merged(aura_data.preview)
 return ROWS[key]

static func age(row:Dictionary,seconds:float,impact:float)->float:
 if impact<=0.:return seconds
 return seconds*row.hit/impact if seconds<impact else seconds-impact+row.hit

static func sprint(t:float)->float:
 # Integrate a linear acceleration into and out of full speed.
 const ramp=.16
 var u:=clampf(t,0.,RUN)
 if u<ramp:return .5*u*u/(ramp*(RUN-ramp))
 if u>RUN-ramp:return 1.-.5*(RUN-u)*(RUN-u)/(ramp*(RUN-ramp))
 return (u-.5*ramp)/(RUN-ramp)

static func leap(t:float)->float:
 var f:=clampf((t-DASH_JUMP)/AIR,0.,1.)
 return 3.33*f*(1.-f)

static func chest(q:Vector3)->Vector3:
 return q+Vector3.UP*ROWS.tide.chest

static func jump(t:float)->float:
 var f:=clampf((t+.99)/1.17,0.,1.)
 return 7.8*f*(1.-f)

static func stops(i:int)->float:
 return 0. if i==0 else ROWS.current.after[i-1]

static func sweep_point(p:Vector3,q:Vector3,i:int)->Vector3:
 var d:=q-p
 var j:Vector2=SWEEPS[i]
 return p.lerp(q,j.x)+Vector3(-d.z,0.,d.x)*j.y

static func face(i:int)->Vector3:
 return Vector3(cos(CONTACT[i]),0.,-sin(CONTACT[i]))

static func cross_step(t:float)->float:
 return smoothstep(-.092,-.043,t)

# Phase along the four authored sword poses. Match the blade reach even if the intervals differ.
static func slash_pose(t:float)->float:
 const track=Vector4(.0,.24,.47,.71)
 if t<=.0:return t
 for i in range(1,4):
  if t<=stops(i):return remap(t,stops(i-1),stops(i),track[i-1],track[i])
 return track.w+(t-stops(3))

static func spin(t:float)->float:
 var a:=CONTACT[0]-TAU*smoothstep(SWING.x,SWING.y,0.)
 a+=.874*(1.-smoothstep(-.153,SWING.x,t))
 for i in SWEEPS.size():
  var u:=t-stops(i)
  if i:a+=(CONTACT[i]-CONTACT[i-1])*cross_step(u)
  a+=TAU*smoothstep(SWING.x,SWING.y,u)
 return a-.531*smoothstep(.077,.34,t-stops(3))+.594*smoothstep(.44,1.19,t-stops(3))

static func dancer(p:Vector3,q:Vector3,t:float)->Vector3:
 var v:=p
 for i in range(1,SWEEPS.size()):
  var to:=stops(i)
  v=v.lerp(sweep_point(p,q,i),cross_step(t-to))
 return v
