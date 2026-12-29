# One clock for the back socket, six kinds of wings, their accents and the lab's chapter controls.
extends RefCounted
enum {ALL,CALL,REST,RUN,HOVER,BURST,FADE}
const SWORD=2.17
static var sheet:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://skills/flight/beats.json"))
static var rows:Dictionary=sheet.wings
static var keys:=rows.keys()
static var marks:Array=sheet.marks
static var hit:float=sheet.impact
static var life:float=marks[-1]

static func chapter(key:String,part:int)->Dictionary:
 var start:=offset(part)
 var end:float=marks[part] if part else life
 var ticks:=[] if part else marks.slice(1,-1)
 var contacts:=[]
 if part==ALL or part==BURST:contacts.append(hit-start)
 return {"name":rows[key].name,"note":rows[key].note,"life":end-start,"hit":hit-start,"after":[],
  "markers":ticks+contacts,"start":start}

static func offset(part:int)->float:
 return marks[part-1] if part else 0.

static func section(t:float)->int:
 for i in range(CALL,FADE):
  if t<marks[i]:return i
 return FADE

static func weight(t:float,part:int,ease:float)->float:
 var start:float=marks[part-1]
 var end:float=marks[part]
 return smoothstep(start,start+ease,t)*(1.-smoothstep(end-ease,end,t))

static func spread(t:float)->float:
 return smoothstep(.04,marks[CALL]-.21,t)*(1.-smoothstep(marks[BURST]+.05,life-.18,t))

static func lift(t:float)->float:
 return weight(t,HOVER,.61)*(1.17-.116*cos((t-marks[RUN])*TAU/.91-.63))

# Local seconds for a specific action. Sustained actions can continue without rewinding a wingbeat.
static func motion(seconds:float,part:int)->Color:
 var t:=seconds+offset(part)
 var sustained:=part>=REST and part<=HOVER
 var wind:float=weight(t,HOVER,.4)-weight(t,RUN,.32)
 if sustained:wind=1. if part==HOVER else (-1. if part==RUN else 0.)
 return Color(t,1. if sustained else spread(t),wind,-3. if sustained else clampf(t-hit,-3.,3.))
