//! Lays out a new battlefield from the player's seed and options. The steps, numbers and random draws follow the web
//! generator (games/bastion3d/src/world/map-gen.ts), so one seed gives the same land in both games.
mod chart;
mod dress;
mod noise;
mod ramps;
mod relief;
mod shapes;
pub mod soil;
#[cfg(test)]
mod tests;
mod water;
mod wide;
mod woods;
use super::{BROAD, Board, FOUND, RESERVED};
use crate::math::double;
use crate::model::P;
pub(crate) use noise::Draw;
use serde::{Deserialize, Serialize};
const FREE: u8 = 0;
const TREE: u8 = 1;
const WATER: u8 = 3;
const CLIFF: u8 = 4;
const TAU: f64 = std::f64::consts::TAU;
const DIRS: [(i32, i32); 4] = [(1, 0), (-1, 0), (0, 1), (0, -1)];
/// Plateaus left without a ramp sink a level, then ramps are cut again, at most this many times.
const STRANDED: usize = 3;
/// Height of one cliff level.
const STEP: f64 = 2.4;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Spawn {
    Pick,
    Random,
    Edge,
    Center,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Water {
    None,
    Lakes,
    Sea,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Relief {
    Flat,
    Highland,
    Citadel,
    Ridge,
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Biome {
    Temperate,
    Snow,
}
/// JSON written by the client may spell a whole number as 192.0.
fn whole<'de, D: serde::Deserializer<'de>>(d: D) -> Result<u32, D::Error> {
    let v = f64::deserialize(d)?;
    if double::fract(v) == 0. && (0. ..=2147483647.).contains(&v) {
        Ok(v as u32)
    } else {
        Err(serde::de::Error::custom("不是有效的整数"))
    }
}
fn wide_whole<'de, D: serde::Deserializer<'de>>(d: D) -> Result<usize, D::Error> {
    whole(d).map(|v| v as usize)
}
/// What decides the land. Weather and fog belong to the match.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Spec {
    #[serde(deserialize_with = "whole")]
    pub seed: u32,
    #[serde(deserialize_with = "wide_whole")]
    pub n: usize,
    pub spawn: Spawn,
    pub trees: crate::data::profile::Density,
    pub water: Water,
    pub relief: Relief,
    pub biome: Biome,
}
/// One tree, in the order of the art buffer.
#[derive(Clone, Copy)]
struct Trunk {
    x: f64,
    z: f64,
    cell: usize,
    size: f64,
    turn: f64,
    dead: bool,
}
/// The land while it is being shaped.
struct Ground<'a> {
    spec: &'a Spec,
    n: usize,
    half: f64,
    block: Vec<u8>,
    level: Vec<u8>,
    height: Vec<f32>,
    camp: (i32, i32),
    side: Option<usize>,
    /// Where the coast lies along its line, one entry per row, and the offset of its noise.
    shore: Vec<f64>,
    tide: f64,
    trees: Vec<Trunk>,
}
/// A finished battlefield with the row that describes it to the rules and the client.
pub struct Land {
    pub spec: Spec,
    pub board: Board,
    pub row: serde_json::Value,
}

impl Ground<'_> {
    fn cell(&self, x: f64, z: f64) -> Option<usize> {
        let (i, j) = (double::floor(x + self.half), double::floor(z + self.half));
        let n = self.n as f64;
        (i >= 0. && j >= 0. && i < n && j < n).then(|| j as usize * self.n + i as usize)
    }
    fn at(&self, c: usize) -> (f64, f64) {
        ((c % self.n) as f64 - self.half + 0.5, (c / self.n) as f64 - self.half + 0.5)
    }
    fn step(&self, c: usize, dx: i32, dz: i32) -> Option<usize> {
        let (x, z) = ((c % self.n) as i32 + dx, (c / self.n) as i32 + dz);
        let n = self.n as i32;
        (x >= 0 && z >= 0 && x < n && z < n).then(|| (z * n + x) as usize)
    }
    fn beside(&self, c: usize) -> impl Iterator<Item = usize> + use<'_> {
        DIRS.into_iter().filter_map(move |(x, z)| self.step(c, x, z))
    }
    fn around(&self, c: usize) -> impl Iterator<Item = usize> + use<'_> {
        (-1..=1).flat_map(move |z| (-1..=1).filter_map(move |x| self.step(c, x, z))).filter(move |o| *o != c)
    }
    fn home(&self) -> usize {
        self.cell(self.camp.0.into(), self.camp.1.into()).unwrap_or_default()
    }
    /// Metres from the camp's centre.
    fn away(&self, x: f64, z: f64) -> f64 {
        double::sqrt(double::square(x - f64::from(self.camp.0)) + double::square(z - f64::from(self.camp.1)))
    }
    /// 4-connected patches of cells with equal keys at or above 0, numbered in scan order.
    fn patches(&self, key: impl Fn(usize) -> i32) -> (Vec<i32>, Vec<usize>) {
        let keys: Vec<i32> = (0..self.block.len()).map(key).collect();
        let mut id = vec![-1; keys.len()];
        let mut size = Vec::new();
        let mut todo = Vec::new();
        for first in 0..keys.len() {
            if keys[first] < 0 || id[first] >= 0 {
                continue;
            }
            let p = size.len() as i32;
            id[first] = p;
            todo.push(first);
            let mut count = 0;
            while let Some(c) = todo.pop() {
                count += 1;
                for o in self.beside(c) {
                    if id[o] < 0 && keys[o] == keys[c] {
                        id[o] = p;
                        todo.push(o)
                    }
                }
            }
            size.push(count)
        }
        (id, size)
    }
    fn fell(&mut self, cut: &[usize]) {
        for &c in cut {
            self.block[c] = FREE
        }
        self.trees.retain(|t| self.block[t.cell] == TREE)
    }
    /// The seat of the first keep, whole metres, clear of the edge and the sea.
    fn plan_camp(&mut self) {
        if self.spec.spawn == Spawn::Center {
            return;
        }
        let reach = (self.half - 38.).max(0.);
        let edge = self.spec.spawn == Spawn::Edge;
        let mut r = Draw::new(self.spec.seed.wrapping_mul(13).wrapping_add(if edge { 97 } else { 41 }));
        for _ in 0..36 {
            let a = r.roll() * TAU;
            let share = if edge { 0.52 + 0.24 * r.roll() } else { 0.18 + (0.56 - 0.18) * r.roll() };
            let (mut dx, mut dz) = (double::cos(a), double::sin(a));
            if edge {
                let m = dx.abs().max(dz.abs());
                dx /= m;
                dz /= m
            }
            let round = |v: f64| double::floor(v * reach * share + 0.5);
            let (x, z) = (round(dx), round(dz));
            if self.inland(x, z) < 24. {
                continue;
            }
            self.camp = (x as i32, z as i32);
            return;
        }
    }
    fn open_low(&self, c: usize) -> bool {
        let low = |o: usize| self.block[o] == FREE && self.level[o] == 0;
        low(c) && self.around(c).all(low)
    }
    /// A freely chosen base may stand anywhere, so the camp marks the largest lowland instead.
    fn snap_camp(&mut self) {
        if self.spec.spawn != Spawn::Pick {
            // A drawn place may touch a cliff or the shore. The keep then moves to the nearest level yard.
            let yard = |c: &usize| {
                (-3..=3).all(|z| {
                    (-3..=3).all(|x| {
                        self.step(*c, x, z).is_some_and(|o| self.block[o] == FREE && self.level[o] == self.level[*c])
                    })
                })
            };
            let far = |c: &usize| {
                let (x, z) = self.at(*c);
                self.away(x, z)
            };
            if !yard(&self.home())
                && let Some(c) = (0..self.block.len()).filter(yard).min_by(|a, b| far(a).total_cmp(&far(b)))
            {
                let (x, z) = self.at(c);
                self.camp = (double::floor(x) as i32, double::floor(z) as i32)
            }
            return;
        }
        let (id, size) = self.patches(|c| if self.block[c] == FREE && self.level[c] == 0 { 0 } else { -1 });
        let Some(best) = (0..size.len()).rev().max_by_key(|&p| size[p]).map(|p| p as i32) else { return };
        let now = self.home();
        if id[now] == best && self.open_low(now) {
            return;
        }
        let far = |c: usize| {
            let (x, z) = self.at(c);
            x * x + z * z
        };
        if let Some(c) =
            (0..id.len()).filter(|&c| id[c] == best && self.open_low(c)).min_by(|&a, &b| far(a).total_cmp(&far(b)))
        {
            let (x, z) = self.at(c);
            self.camp = (double::floor(x) as i32, double::floor(z) as i32)
        }
    }
    /// The lowest cell touching each corner. Water counts at its surface unless all four cells are wet.
    fn corners(&self) -> Vec<f32> {
        let n = self.n;
        let mut out = Vec::with_capacity((n + 1) * (n + 1));
        for z in 0..=n {
            for x in 0..=n {
                let (mut low, mut bed, mut wet) = (f64::INFINITY, 0., 0);
                for j in [z.saturating_sub(1), z.min(n - 1)] {
                    for i in [x.saturating_sub(1), x.min(n - 1)] {
                        let h = f64::from(self.height[j * n + i]);
                        if self.block[j * n + i] == WATER {
                            bed += h;
                            wet += 1;
                            low = low.min(0.)
                        } else {
                            low = low.min(h)
                        }
                    }
                }
                out.push(if wet == 4 { bed / 4. } else { low } as f32)
            }
        }
        out
    }
}

/// Lays `spec` out. `donors` are the authored battlefields, whose landmarks and wildlife settle on the new land.
pub fn forge(spec: &Spec, donors: &[serde_json::Value]) -> Result<Land, String> {
    if !matches!(spec.n, 144 | 192 | 256 | 320 | 384 | 512) || spec.seed > i32::MAX as u32 {
        return Err("地图选项无效".into());
    }
    let n = spec.n;
    let mut g = Ground {
        spec,
        n,
        half: n as f64 * 0.5,
        block: vec![FREE; n * n],
        level: vec![0; n * n],
        height: vec![0.; n * n],
        camp: (0, 0),
        side: None,
        shore: vec![],
        tide: 0.,
        trees: vec![],
    };
    g.plan_sea();
    g.plan_camp();
    g.raise();
    g.flood();
    g.cliffs();
    g.snap_camp();
    let mut keep = g.ramps();
    for _ in 0..STRANDED {
        if !g.lower_stranded() {
            break;
        }
        g.cliffs();
        g.snap_camp();
        keep = g.ramps();
    }
    let corner = g.corners();
    g.forests(&keep);
    g.open_pockets();
    let plan = g.dress(donors)?;
    let broad = g.widen(&plan.solid);
    let mut tiles: Vec<[u8; 4]> = (0..n * n)
        .map(|c| [g.block[c], g.level[c], u8::from(broad[c]) * BROAD + u8::from(plan.kept[c]) * RESERVED, 0])
        .collect();
    for c in g.sites(&corner, &plan.kept) {
        tiles[c][2] |= FOUND
    }
    let mut art = Vec::with_capacity(g.trees.len() * 5);
    for t in &g.trees {
        art.extend([t.x as f32, t.z as f32, t.size as f32, t.turn as f32, f32::from(t.dead)])
    }
    let trees = art.as_chunks::<5>().0.iter().map(|a| P(a[0], a[1])).collect();
    let zones = super::picture::zones(&[], n);
    let board = Board { key: donors.len(), n, tiles, corner, trees, art, zones };
    let row = g.describe(&board, plan)?;
    Ok(Land { spec: spec.clone(), board, row })
}
