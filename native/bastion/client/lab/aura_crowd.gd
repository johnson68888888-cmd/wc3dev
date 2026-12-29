# Exercise all eight sources together in the same mass battle as the cast benches.
extends RefCounted
const Book=preload("res://skills/book.gd")
const LOADS=[0,1,8,16,32]
const ROTATE=[0,8,32]
var owners:=[]
var centre:Vector3

func setup(bank,where:Vector2)->void:
 centre=Vector3(where.x,0.,where.y)
 var names:=Book.AURAS.keys()
 for i in LOADS[-1]:
  owners.append(bank.source(names[i%names.size()],113+i*37,bearer.bind(i)))

func bearer(t:float,i:int)->Vector3:
 var side:=int(i/8)
 var x:=-9.+6.*(i%4)+2.68*(side%2)
 var z:=-4.6+6.28*(int(i/4)%2)+3.24*int(side/2)
 return centre+Vector3(x+1.47*sin(t*1.81+i*2.6),0.,z+.86*cos(t*2.+i*3.91))

func submit(bank,count:int,t:float)->void:
 bank.begin()
 for i in count:
  var age:=2.38+t+.227*i
  var owner=owners[i]
  bank.aura(owner,bearer(age,i),Book.AURAS[owner.key].radius,age)
 bank.finish()
