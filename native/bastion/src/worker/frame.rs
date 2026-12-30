//! Three reusable render packets. Large terrain and occupancy data change independently of transforms.
use super::*;
use crate::{probe::Lots, view::View};
use glam::Vec3;
use serde_json::Value;
use std::time::Instant;
#[derive(Default)]
pub(super) struct Cache {
    pub terrain: Arc<[f32]>,
    lots: Arc<Lots>,
    radar_at: u32,
    vision_at: u32,
    kit_at: u32,
    ledger: Option<Arc<crate::legacy::Ledger>>,
    roster: Vec<u32>,
    cargo: Arc<str>,
    academy: Arc<str>,
    panel: Arc<Value>,
    generation: u64,
}
#[derive(Default)]
pub struct Frame {
    pub(super) view: View,
    pub(super) ui: Arc<crate::local::Selection>,
    pub tick: u32,
    pub panel: Arc<Value>,
    /// How the panel differs from the one of the packet before. Empty when this packet carries no picture.
    pub(super) news: String,
    pub(super) review: Option<Value>,
    pub academy: Arc<str>,
    pub cargo: Arc<str>,
    pub(crate) ledger: Option<Arc<crate::legacy::Ledger>>,
    pub(super) events: Vec<crate::events::Message>,
    reset: bool,
    bins: usize,
    foes: u32,
    seat: crate::model::SeatId,
    pub(super) update_map: bool,
    pub(super) update_fog: bool,
    pub(super) radar: Vec<u8>,
    pub(super) fog: Vec<u8>,
    pub(super) actual: u32,
    pub(super) credits: u32,
    pub(super) replies: Vec<Reply>,
    pub(super) cost: u64,
    pub(super) generation: u64,
}
impl Cache {
    pub fn new(t: &[f32]) -> Self {
        Self { terrain: t.into(), ..Self::default() }
    }
    /// Keep the panel for the next packet and write down how it differs from the last one.
    fn tell(&mut self, panel: Value, generation: u64, news: &mut String) -> Arc<Value> {
        // The stream drops the packets of an older battle, so the first of a new one has nothing to build on.
        if std::mem::replace(&mut self.generation, generation) != generation {
            self.panel = Default::default()
        }
        news.clear();
        news::write_news(&self.panel, &panel, news);
        self.panel = panel.into();
        self.panel.clone()
    }
}
impl Frame {
    pub(super) fn fill(&mut self, s: &mut Session, cache: &mut Cache, reset: bool, recheck: bool) {
        let (g, r) = (&mut s.game, &s.rules);
        let begin = Instant::now();
        self.tick = g.s.step;
        g.retire_targets();
        self.reset = reset;
        self.bins = g.s.seats[g.s.acting].eyes.n;
        self.foes = g.s.foes();
        self.seat = g.s.acting;
        self.ui.clone_from(&g.ui);
        self.view.style = s.view.style;
        self.view.pack_after(&mut s.view, g, r, reset);
        Lots::update(&mut cache.lots, g, reset);
        self.view.survey.update(g, r, &cache.lots, &cache.terrain);
        g.timings.add(crate::timing::PACKET, begin);
        let begin = Instant::now();
        let watching = self.review.is_some();
        let panel = g.panel(r, &mut cache.roster, self.review.take());
        self.panel = cache.tell(panel, self.generation, &mut self.news);
        if watching || g.lab.is_some() {
            cache.ledger = None;
        } else if reset || cache.kit_at != g.s.seats[g.s.acting].kit.revision || g.s.end != 0 {
            cache.ledger = crate::legacy::Ledger::read(&g.s, r).map(Arc::new);
        }
        self.ledger.clone_from(&cache.ledger);
        if reset || cache.kit_at != g.s.seats[g.s.acting].kit.revision {
            cache.kit_at = g.s.seats[g.s.acting].kit.revision;
            cache.cargo = g.s.cargo(r).into();
        }
        self.update_map = reset || recheck || self.tick >= cache.radar_at + 4;
        if self.update_map {
            cache.academy = g.academic_panel(r).into()
        }
        self.academy.clone_from(&cache.academy);
        self.cargo.clone_from(&cache.cargo);
        g.timings.add(crate::timing::SUMMARY, begin);
        let begin = Instant::now();
        if self.update_map {
            g.draw_map(r, &self.view.dots, &self.view.style, &mut self.radar);
            cache.radar_at = self.tick;
        }
        self.update_fog = reset || cache.vision_at != g.s.seats[g.s.acting].eyes.revision;
        if self.update_fog {
            self.fog.clone_from(&g.s.seats[g.s.acting].eyes.mask);
            cache.vision_at = g.s.seats[g.s.acting].eyes.revision
        }
        std::mem::swap(&mut self.events, &mut g.s.events.rows);
        g.timings.add(crate::timing::RADAR, begin)
    }
    pub(super) fn present(&mut self, r: &Rules, stage: &mut crate::effects::Stage, fog: &[u8]) {
        if self.reset {
            stage.reset()
        }
        let p = &self.view.survey;
        let lens = crate::effects::Lens {
            board: p.board(),
            heights: &p.heights,
            fog,
            bins: self.bins,
            foes: self.foes,
            seat: self.seat,
        };
        stage.receive(r, &self.events, self.tick, lens, &mut self.view.tracers);
        self.events.clear();
    }
    pub fn hit_actor(&self, eye: [f32; 3], ray: [f32; 3], pad: f32, foes: bool) -> i64 {
        crate::probe::pick_actor(
            self.view.survey.actors.iter().copied(),
            Vec3::from_array(eye),
            Vec3::from_array(ray),
            pad,
            foes,
        )
    }
    pub fn whereabouts(&self, id: u32) -> Option<[f32; 2]> {
        self.view.survey.actors.iter().find(|u| u.id == id && u.visible).map(|u| [u.pos.0, u.pos.1])
    }
    pub fn batch(&self, index: i32) -> &[f32] {
        self.view.batch(index)
    }
    pub fn detail_slots(&self, kind: usize) -> &[u32] {
        &self.view.slots[kind]
    }
    pub fn active_batches(&self) -> impl Iterator<Item = i32> + '_ {
        self.view.active_batches()
    }
    pub fn felled(&self) -> &[i32] {
        &self.view.survey.lots.felled
    }
    pub fn scene(&self) -> &crate::deeds::Scene {
        &self.view.scene
    }
    pub fn heights(&self) -> &[f32] {
        let p = &self.view.survey;
        p.board().map_or(&p.heights, |b| &b.corner)
    }
    pub fn landscape(&self) -> &[u8] {
        self.view.survey.board().map_or(&[], |b| b.tiles.as_flattened())
    }
    pub fn trees(&self) -> &[f32] {
        self.view.survey.board().map_or(&[], |b| &b.art)
    }
    pub(super) fn check(&self, r: &Rules, k: usize, p: P, vertical: bool) -> Result<(), &'static str> {
        self.view.survey.test_site(r, crate::kinds::Building::at(k), p, vertical)
    }
}
