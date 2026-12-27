//! Godot native integration. The bridge never owns a second command clock.
mod city;
mod climate;
mod combat;
mod effects;
mod forts;
mod game;
mod gear;
mod hero;
mod march;
mod model;
mod orders;
mod research;
mod rules;
mod space;
#[cfg(test)]
mod tests;
mod view;
mod war;
mod waves;
use game::Sim;
use godot::prelude::*;
use model::*;
use view::View;
struct Bastion;
#[gdextension]
unsafe impl ExtensionLibrary for Bastion {}

#[derive(GodotClass)]
#[class(base=RefCounted, init)]
pub struct BastionSim {
    rules: Option<Rules>,
    game: Sim,
    view: View,
}
#[godot_api]
impl BastionSim {
    #[func]
    fn configure(&mut self, table: GString, trees: PackedFloat32Array, terrain: PackedFloat32Array) {
        self.rules = Some(Rules::read(&table.to_string()));
        self.game.terrain = terrain.as_slice().to_vec();
        self.game.forest =
            trees.as_slice().as_chunks::<2>().0.iter().map(|a| P(a[0], a[1])).filter(|p| p.inside()).collect();
    }
    #[func]
    fn begin(&mut self, seed: i64, level: f32, mass: bool) {
        self.game.start(self.rules.as_ref().unwrap(), seed as u32, level, mass);
        self.sync()
    }
    #[func]
    fn five(&mut self, formation: PackedFloat32Array, style: i32, tier: i32) -> bool {
        if !self.game.five(self.rules.as_ref().unwrap(), formation.as_slice(), style as u8, tier as usize) {
            return false;
        }
        self.sync();
        true
    }
    #[func]
    fn trial(&mut self, k: i32) {
        self.game.trial(self.rules.as_ref().unwrap(), k as usize);
        self.sync()
    }
    #[func]
    fn command(&mut self, text: GString) -> GString {
        let result = self.game.command(self.rules.as_ref().unwrap(), &text.to_string());
        if let Err(msg) = result {
            return GString::from(msg);
        }
        self.sync();
        GString::new()
    }
    #[func]
    fn check_site(&self, key: i32, x: f32, z: f32, vertical: bool) -> GString {
        match self.game.placement(self.rules.as_ref().unwrap(), key as usize, P(x, z), vertical) {
            Ok(_) => GString::new(),
            Err(text) => GString::from(text),
        }
    }
    #[func]
    fn advance(&mut self, count: i32) -> i64 {
        let before = self.game.s.step;
        for _ in 0..count.clamp(0, 10000) {
            self.game.step(self.rules.as_ref().unwrap());
        }
        self.sync();
        (self.game.s.step - before) as i64
    }
    #[func]
    fn cargo(&self) -> GString {
        self.game.s.cargo(self.rules.as_ref().unwrap()).as_str().into()
    }
    #[func]
    fn academy(&self) -> GString {
        self.game.academic_panel(self.rules.as_ref().unwrap()).as_str().into()
    }
    #[func]
    fn summary(&self) -> GString {
        self.game.summary(self.rules.as_ref().unwrap()).as_str().into()
    }
    #[func]
    fn batch(&self, index: i32) -> PackedFloat32Array {
        let row = match index {
            -1 => &self.view.tracers,
            -2 => &self.view.spots,
            -3 => &self.view.dots,
            -4 => &self.view.fires,
            _ => match self.view.batches.get(index as usize) {
                Some(row) => row,
                None => return PackedFloat32Array::new(),
            },
        };
        PackedFloat32Array::from(row.as_slice())
    }
    #[func]
    fn felled(&self) -> PackedInt32Array {
        let rows: Vec<i32> =
            self.game.s.trees.iter().enumerate().filter(|(_, t)| t.stock == 0).map(|(i, _)| i as i32).collect();
        rows.as_slice().into()
    }
    #[func]
    fn minimap(&self) -> PackedByteArray {
        let mut image = vec![0u8; SIDE * SIDE * 4];
        let mut mark = |i: usize, col: [u8; 4]| image[i * 4..i * 4 + 4].copy_from_slice(&col);
        for t in &self.game.s.trees {
            if t.stock > 0 {
                mark(t.p.cell(), [83, 103, 68, 255]);
            }
        }
        for v in self.view.dots.as_chunks::<3>().0 {
            let col = if v[2] == 1. { [139, 218, 239, 255] } else { [245, 90, 62, 255] };
            mark(P(v[0], v[1]).cell(), col);
        }
        for b in &self.game.s.sites {
            for i in crate::space::footprint(b.p, self.rules.as_ref().unwrap().buildings[b.k].dims(b.vertical)) {
                mark(i, [248, 207, 125, 255]);
            }
        }
        image.as_slice().into()
    }
    #[func]
    fn events(&mut self) -> i64 {
        std::mem::take(&mut self.game.sound) as i64
    }
    #[func]
    fn snapshot(&self) -> GString {
        self.game.save().as_str().into()
    }
    #[func]
    fn restore(&mut self, data: GString) -> bool {
        if !self.game.restore(self.rules.as_ref().unwrap(), &data.to_string()) {
            return false;
        }
        self.sync();
        true
    }
    fn sync(&mut self) {
        self.view.pack(&self.game, self.rules.as_ref().unwrap())
    }
}
