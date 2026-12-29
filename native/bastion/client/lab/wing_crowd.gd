# Reuse the same battlefield, camera, clocks and CSV as the cast load test. Run sustained wings and bursts separately.
extends "res://lab/skill_siege.gd"
const Flight=preload("res://skills/flight/score.gd")
var burst:=false

func run(host,path:String)->void:
 var args:=OS.get_cmdline_user_args()
 burst=args.has("burst")
 levels=[0,1,6]
 live_loads=levels
 keys=Flight.keys
 print("WING CROWD phase=","burst" if burst else "rest")
 if args.has("moving"):await super.run(host,path)
 else:await frozen_battle(host,path)

func submit(count:int,t:float)->void:
 bank.begin()
 for i in count:
  var key:String=keys[i]
  var x:=.0 if count==1 else float(i%3-1)*7.16
  var z:=.0 if count==1 else (-3.78 if i<3 else 3.24)
  var p:Vector3=bank.on_ground(Vector3(where.x+x,.0,where.y+z))
  var anchor:=Transform3D(Basis(Vector3.UP,.21),p)
  var socket:=anchor.translated(Vector3.UP*(1.41+.038*sin(2.41*t+float(i))))
  var age:=Flight.hit-.38+t if burst else 2.1+t
  bank.wing(key,socket,age,1.,Flight.ALL,83+i,anchor)
 bank.finish()
