//! Godot native integration. The bridge never owns a second command clock.
mod city;
mod climate;
mod combat;
#[cfg(test)]
mod digest;
mod effects;
mod forts;
mod frontier;
mod game;
mod gear;
mod hero;
mod march;
mod model;
mod orders;
mod research;
mod rules;
mod space;
mod tactics;
#[cfg(test)]
mod tests;
mod timing;
#[cfg(test)]
mod traces;
mod view;
mod war;
mod waves;
mod wild;
mod world;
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
    fn configure(&mut self, table: GString, trees: PackedFloat32Array, terrain: PackedFloat32Array, folder: GString) {
        self.game.data = std::path::PathBuf::from(folder.to_string());
        self.rules = Some(Rules::read(&table.to_string()));
        self.game.terrain = terrain.as_slice().to_vec();
        self.game.forest = trees
            .as_slice()
            .as_chunks::<2>()
            .0
            .iter()
            .map(|a| P(a[0], a[1]))
            .filter(|p| p.in_grid(world::ARENA))
            .collect();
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
    fn encounter(&mut self, k: i32, kind: i32) {
        self.game.encounter(self.rules.as_ref().unwrap(), k as usize, kind as u8);
        self.sync()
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
    fn profile(&mut self, capture: bool) {
        self.game.timings.record(capture)
    }
    #[func]
    fn costs(&self) -> GString {
        self.game.timings.csv().as_str().into()
    }
    #[func]
    fn advance(&mut self, count: i32) -> i64 {
        let before = self.game.s.step;
        for _ in 0..count.clamp(0, 10000) {
            self.game.step(self.rules.as_ref().unwrap());
        }
        self.sync();
        self.game.timings.mark(18);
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
    fn summary(&mut self) -> GString {
        let start = std::time::Instant::now();
        let text = self.game.summary(self.rules.as_ref().unwrap());
        self.game.timings.add(19, start);
        text.as_str().into()
    }
    #[func]
    fn hit_actor(&self, eye: Vector3, ray: Vector3, pad: f32, foes: bool) -> i64 {
        self.game.pick_actor(self.rules.as_ref().unwrap(), eye, ray, pad, foes)
    }
    #[func]
    fn active_batches(&self) -> PackedInt32Array {
        self.view.batches.iter().enumerate().filter(|(_, buf)| !buf.is_empty()).map(|(i, _)| i as i32).collect()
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
    fn minimap(&mut self) -> PackedByteArray {
        let start = std::time::Instant::now();
        let pixels = self.game.map_pixels(self.rules.as_ref().unwrap(), &self.view.dots);
        self.game.timings.add(20, start);
        pixels.as_slice().into()
    }
    #[func]
    fn preview(&self, k: i32) -> PackedByteArray {
        let r = self.rules.as_ref().unwrap();
        let Some(board) = self.game.board_for(r, k as usize) else { return PackedByteArray::new() };
        board.thumbnail(r.maps[board.key].map.biome == "snow").as_slice().into()
    }
    #[func]
    fn explore(&mut self, k: i32, p: Vector2, difficulty: f32, fog: bool, sky: i32) -> GString {
        if let Err(msg) =
            self.game.expedition(self.rules.as_ref().unwrap(), k as usize, P(p.x, p.y), difficulty, fog, sky as usize)
        {
            return GString::from(msg);
        }
        self.sync();
        GString::new()
    }
    #[func]
    fn fog(&self) -> PackedByteArray {
        self.game.s.eyes.mask.as_slice().into()
    }
    #[func]
    fn heights(&self) -> PackedFloat32Array {
        self.game.board.as_ref().map_or(&self.game.terrain, |m| &m.corner).as_slice().into()
    }
    #[func]
    fn trees(&self) -> PackedFloat32Array {
        self.game.board.as_ref().map_or_else(PackedFloat32Array::new, |m| m.art.as_slice().into())
    }
    #[func]
    fn landscape(&self) -> PackedByteArray {
        self.game.board.as_ref().map_or_else(PackedByteArray::new, |m| m.tiles.as_flattened().into())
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
