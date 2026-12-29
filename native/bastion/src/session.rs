//! Typed, engine-free entry points shared by the interactive client, replay checks and native benchmarks.
use crate::{game::Sim, model::*, probe::Placement, view::View, world::ARENA};
use glam::Vec3;
use std::{path::PathBuf, time::Instant};

pub struct Session {
    pub(crate) rules: std::sync::Arc<Rules>,
    pub(crate) game: Sim,
    pub(crate) view: View,
    pub(crate) stage: crate::effects::Stage,
}
impl Session {
    pub fn new(content: &crate::Catalog, trees: &[f32], terrain: &[f32], data: PathBuf) -> Self {
        let forest = trees.as_chunks::<2>().0.iter().map(|q| P(q[0], q[1])).filter(|p| p.in_grid(ARENA)).collect();
        let game = Sim { terrain: terrain.to_vec(), forest, data, ..Sim::default() };
        Self { game, rules: content.rules.clone(), view: View::default(), stage: Default::default() }
    }
    pub fn begin(&mut self, seed: u32, level: f32, mass: bool) {
        self.game.start(&self.rules, seed, level, mass);
        self.reset_stage()
    }
    pub fn five(&mut self, formation: &[f32], style: u8, tier: usize) -> bool {
        if !self.game.five(&self.rules, formation, style, tier) {
            return false;
        }
        self.reset_stage();
        true
    }
    pub fn trial(&mut self, k: usize) {
        self.game.trial(&self.rules, UnitKind::at(k));
        self.reset_stage()
    }
    pub fn encounter(&mut self, k: usize, kind: u8) {
        self.game.encounter(&self.rules, UnitKind::at(k), crate::wild::Aspect::from_menu(kind));
        self.reset_stage()
    }
    /// Swaps the rule set. The caller opens a new battle or a save made with the same rules next.
    pub fn adopt(&mut self, content: &crate::Catalog) {
        self.rules = content.rules.clone()
    }
    pub fn style(&mut self, style: crate::view::Style) {
        self.view.style = style
    }
    pub fn command(&mut self, text: &str) -> Result<(), &'static str> {
        self.game.command(&self.rules, text)?;
        self.sync();
        Ok(())
    }
    pub fn check_site(&self, key: usize, x: f32, z: f32, vertical: bool) -> Result<(), &'static str> {
        self.game.placement(&self.rules, Building::at(key), P(x, z), vertical)
    }
    pub fn plan(&self, k: usize, p: [f32; 2], q: [f32; 2], vertical: bool) -> crate::probe::Verdict {
        let mut sketch = crate::seats::deputy::Sketch::default();
        sketch.update(&self.game.s);
        let first = crate::seats::deputy::Plot { k: Building::at(k), p: P(p[0], p[1]), vertical };
        sketch.line(&self.game, &self.rules, first, P(q[0], q[1]), self.fog())
    }
    pub fn judge(&self, k: usize, p: [f32; 2], q: [f32; 2], vertical: bool) -> crate::probe::Verdict {
        self.game.judge(&self.rules, Building::at(k), P(p[0], p[1]), P(q[0], q[1]), vertical)
    }
    pub fn facing(&self, p: [f32; 2]) -> f32 {
        self.view.survey.facing(P(p[0], p[1]))
    }
    pub fn grove(&self, p: [f32; 2]) -> (usize, i32) {
        self.game.grove(P(p[0], p[1]), &self.rules)
    }
    pub fn realm(&self) -> Vec<u8> {
        self.game.realm(&self.rules)
    }
    pub fn rings(&self, hover: u32, out: &mut Vec<f32>) {
        let pads = crate::local::pads(&self.game, &self.rules).collect::<Vec<_>>();
        crate::overlay::rings(&self.rules, &self.view.survey.actors, &pads, &self.game.ui, hover, out)
    }
    pub fn bars(&self, mode: i32, out: &mut Vec<f32>) {
        crate::overlay::bars(&self.view.survey.actors, mode, out)
    }
    pub fn whereabouts(&self, id: u32) -> Option<[f32; 2]> {
        self.view.survey.actors.iter().find(|u| u.id == id && u.visible).map(|u| [u.pos.0, u.pos.1])
    }
    pub fn chosen(&self) -> Vec<i32> {
        self.game.ui.report(&self.view.survey.actors)
    }
    pub fn profile(&mut self, on: bool) {
        self.game.timings.record(on)
    }
    pub fn costs(&self) -> String {
        self.game.timings.csv()
    }
    pub fn advance(&mut self, count: u32) -> u32 {
        let before = self.game.s.step;
        for _ in 0..count.min(10000) {
            self.game.step(&self.rules)
        }
        self.sync();
        self.game.timings.mark(crate::timing::PACKET);
        self.game.s.step - before
    }
    pub fn cargo(&self) -> String {
        self.game.s.cargo(&self.rules)
    }
    pub fn academy(&self) -> String {
        self.game.academic_panel(&self.rules)
    }
    pub fn summary(&mut self) -> String {
        let start = Instant::now();
        let text = self.game.summary(&self.rules);
        self.game.timings.add(crate::timing::SUMMARY, start);
        text
    }
    pub fn hit_actor(&self, eye: [f32; 3], ray: [f32; 3], pad: f32, foes: bool) -> i64 {
        self.game.pick_actor(&self.rules, Vec3::from_array(eye), Vec3::from_array(ray), pad, foes)
    }
    pub fn active_batches(&self) -> impl Iterator<Item = i32> + '_ {
        self.view.active_batches()
    }
    pub fn batch(&self, index: i32) -> &[f32] {
        self.view.batch(index)
    }
    pub fn detail_slots(&self, kind: usize) -> &[u32] {
        &self.view.slots[kind]
    }
    pub fn felled(&self) -> impl Iterator<Item = i32> + '_ {
        self.game.s.trees.iter().enumerate().filter(|(_, t)| t.stock == 0).map(|(i, _)| i as i32)
    }
    pub fn minimap(&mut self) -> Vec<u8> {
        let start = Instant::now();
        let mut pixels = Vec::new();
        self.game.draw_map(&self.rules, &self.view.dots, &self.view.style, &mut pixels);
        self.game.timings.add(crate::timing::RADAR, start);
        pixels
    }
    pub fn preview(&self, k: usize) -> Vec<u8> {
        let Some(board) = self.game.board_for(&self.rules, k) else { return vec![] };
        board.thumbnail(self.rules.maps[board.key].map.biome == "snow")
    }
    pub fn chart(&self, k: usize, size: usize) -> Vec<u8> {
        self.game.board_for(&self.rules, k).map_or_else(Vec::new, |b| b.painted(&self.rules, size))
    }
    pub fn council(&mut self, text: &str) -> Result<(), &'static str> {
        let Ok(crate::worker::Launch::Map(lobby)) = serde_json::from_str(text) else {
            return Err("请核对开局设置");
        };
        lobby.open(&mut self.game, &self.rules)?;
        self.reset_stage();
        Ok(())
    }
    pub fn explore(
        &mut self,
        k: usize,
        p: [f32; 2],
        difficulty: f32,
        fog: bool,
        sky: usize,
    ) -> Result<(), &'static str> {
        self.game.expedition(&self.rules, k, P(p[0], p[1]), difficulty, fog, sky)?;
        self.reset_stage();
        Ok(())
    }
    pub fn fog(&self) -> &[u8] {
        &self.game.s.seats[self.game.s.acting].eyes.mask
    }
    pub fn heights(&self) -> &[f32] {
        self.game.board.as_ref().map_or(&self.game.terrain, |m| &m.corner)
    }
    pub fn trees(&self) -> &[f32] {
        self.game.board.as_ref().map_or(&[], |m| m.art.as_slice())
    }
    pub fn landscape(&self) -> &[u8] {
        self.game.board.as_ref().map_or(&[], |m| m.tiles.as_flattened())
    }
    pub fn events(&mut self) -> &str {
        self.stage.take()
    }
    pub fn snapshot(&self) -> String {
        self.game.save()
    }
    pub fn restore(&mut self, data: &str) -> bool {
        if !self.game.restore(&self.rules, data) {
            return false;
        }
        self.reset_stage();
        true
    }
    pub(crate) fn reset_stage(&mut self) {
        self.stage.reset();
        self.sync()
    }
    fn sync(&mut self) {
        self.game.retire_targets();
        self.view.pack(&self.game, &self.rules);
        self.stage.receive(
            &self.rules,
            &self.game.s.events.rows,
            self.game.s.step,
            crate::effects::Lens::from(&self.game),
            &mut self.view.tracers,
        );
        self.game.s.events.rows.clear()
    }
}
impl View {
    pub fn active_batches(&self) -> impl Iterator<Item = i32> + '_ {
        self.batches.iter().enumerate().filter(|(_, buf)| !buf.is_empty()).map(|(i, _)| i as i32)
    }
    pub fn batch(&self, index: i32) -> &[f32] {
        match index {
            -1 => &self.tracers,
            -3 => &self.dots,
            -4 => &self.fires,
            -5 => &self.flags,
            -6 => &self.roll,
            _ => self.batches.get(index as usize).map_or(&[], Vec::as_slice),
        }
    }
}
