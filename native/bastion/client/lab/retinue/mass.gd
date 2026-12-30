# Compare the new casts or an independent retinue with a bare horde at the same simulation steps.
extends "res://skills/retinue/company.gd"
var pets:=false
var centre:Vector3
var names:Array
var histories:Array[Dictionary]=[]
const TEAM=["bastion","hunt","hunt","cavalry","cavalry","cavalry","howdah","swift","swift","swift",
 "kitsune","sovereign","coil","beacon","ark"]
const HEIGHT={"swift":2.64,"beacon":2.27,"ark":3.158}

func setup(bank,where:Vector2,individuals:bool,orders:bool)->void:
 pets=individuals or orders
 centre=Vector3(where.x,.0,where.y)
 names=Book.section("summons").keys()
 if not pets:names.append_array(Book.section("arts").keys())
 for key in names:bank.equip(key)
 if orders:prepare_orders(where)

func levels()->Array:
 return [0,TEAM.size(),TEAM.size()*2] if pets else [0,10,20]

func submit(bank,n:int,t:float)->void:
 bank.begin()
 if not histories.is_empty():
  for i in names.size()*int(n/TEAM.size()):formation(bank,i,t)
 else:
  for i in n:
   if pets:animal(bank,i,t)
   else:cast(bank,i,t)
 bank.finish()

func cast(bank,i:int,t:float)->void:
 var key:String=names[i]
 var row:Dictionary=Book.ROWS[key]
 var z:=float((i/5)%2)*7.8+float(i/10)*3.431-6.1
 var q:Vector3=bank.on_ground(centre+Vector3((i%5-2)*6.378,.0,z))
 var p:Vector3=q-Vector3.RIGHT*row.range
 var marks:=PackedVector3Array()
 if key not in ["rampart","swift","stillness","grapple","hunt","exchange"]:
  for j in 3:marks.append(q+UP*1.09+Vector3.BACK*(j-1)*1.1)
 bank.cast(key,p,q,row.radius,row.hit+t-.259,i+951,Color.WHITE,-1.,Vector3.INF,Vector3.INF,marks)

func animal(bank,i:int,t:float)->void:
 var key:String=TEAM[i%TEAM.size()]
 var x:=6.76*(i%5-2)+1.31*sin(6.283*t+.741*i)
 var z:=4.543*(float(i/5)-2.417)
 var at:Vector3=bank.on_ground(centre+Vector3(x,.0,z))+UP*HEIGHT.get(key,.0)
 var yaw:=PI*.5+.361*sin(t*6.283+2.4*i)
 var root:=Transform3D(Basis(UP,yaw),at)
 var aim:=at+root.basis.z*4.7+UP
 var act:="Attack" if i%5==0 else "Walk"
 bank.companion(key,root,act,fposmod(.27*i+t,1.),455+i,1.,float(i%2),aim,.29,t)

# Translate the immutable rehearsal once. The measured loop pays for interpolation, attachments and live effects.
func prepare_orders(where:Vector2)->void:
 var total:=0
 for i in names.size()*2:
  var key:String=names[i%names.size()]
  var offset:=where+Vector2((i%4-1.5)*7.673,(i/4-2)*5.134)
  var text:String=ClassDB.class_call_static("BastionCompanions","rehearse",key,4,1)
  var scene:Dictionary=JSON.parse_string(text)
  total+=int(scene.tuning.count)
  for frame in scene.frames:
   for m in frame.members:
    for point in [m.at,m.aim]:shift(point,offset)
   for e in frame.impacts:
    for point in [e.contact,e.origin,e.destination]:shift(point,offset)
  histories.append(scene)
 assert(total==TEAM.size()*2)
 print("FORMATIONS groups=",histories.size()," members=",total)

static func shift(point:Array,offset:Vector2)->void:
 point[0]+=offset.x
 point[1]+=offset.y

func formation(bank,i:int,time:float)->void:
 var key:String=names[i%names.size()]
 var scene:=histories[i]
 var t:=fposmod(time+i*.683,scene.life)
 var at:float=t*scene.hz
 var tick:=floori(at)
 var frames:Array=scene.frames
 var members:Array=frames[tick].members
 var base:=400+i*8
 for j in members.size():
  bank.follower(key,members[j],frames[tick+1].members[j],at-tick,base+j,j,t)
 for k in range(maxi(0,tick-16),tick+1):
  for e in frames[k].impacts:
   bank.contact(e,(at-k)/scene.hz,base+int(e.slot))
