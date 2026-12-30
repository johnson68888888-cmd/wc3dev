# The shields move on, but their marks stay put. Only the age of each draw changes after contact.
extends RefCounted
const Pool=preload("res://skills/pool.gd")
const GRIT=.8
const DUST=.75
var world
var randoms:Array[Vector4]
var tint:Color
var faults:Array[Basis]=[]
var chips:=PackedColorArray()
var dust:=PackedColorArray()
var cleft:Color
var debris:Basis
var cloud:Basis
var soil:Color

## Record the same crack, scatter and dust as the other hammer blows, once for each landing spot.
func emit(key:String,_p:Vector3,axes:Basis,data:Color)->void:
 match key:
  "crack":
   faults.append(axes)
   cleft=data
  "stones":
   debris=axes
   chips.append(data)
  "soil":
   cloud=axes
   soil=tint
   dust.append(data)

func draw(b:Pool,p:Vector3,age:float,i:int)->void:
 b.tint=Color.WHITE
 cleft.r=age
 b.emit("crack",p,faults[i],cleft)
 if age>=GRIT:return
 var grit:=chips[i]
 grit.g=age
 b.tint=Color.BLACK
 b.emit("stones",p,debris,grit)
 if age<=0. or age>=DUST:return
 var veil:=dust[i]
 veil.r=age
 b.tint=soil
 b.emit("soil",p,cloud,veil)
