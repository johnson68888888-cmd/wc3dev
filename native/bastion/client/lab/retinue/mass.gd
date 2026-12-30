# Compare the new casts or an independent retinue with a bare horde at the same simulation steps.
extends "res://skills/retinue/company.gd"
var pets:=false
var centre:Vector3
var names:Array
const TEAM=["bastion","hunt","hunt","cavalry","cavalry","cavalry","howdah","swift","swift","swift",
 "kitsune","sovereign","coil","beacon","ark"]
const HEIGHT={"swift":2.64,"beacon":2.27,"ark":3.158}

func setup(bank,where:Vector2,individuals:bool)->void:
 pets=individuals
 centre=Vector3(where.x,.0,where.y)
 names=Book.section("summons").keys()
 if not pets:names.append_array(Book.section("arts").keys())
 for key in names:bank.equip(key)

func levels()->Array:
 return [0,TEAM.size(),TEAM.size()*2] if pets else [0,10,20]

func submit(bank,n:int,t:float)->void:
 bank.begin()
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
