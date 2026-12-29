//! Terrain assets stay outside saved state. The drill keeps its benchmark terrain, trees and coordinates.
use crate::math;
use crate::{game::Sim, model::*};
pub mod defs;
pub mod forge;
mod glances;
mod picture;
pub mod spawn;
mod start;
pub mod vision;
use defs::*;
pub use glances::Glances;
/// The key of a battlefield laid out from the player's own seed and options.
pub const CUSTOM: &str = "core:custom";
pub const ARENA: usize = 192;
pub const LAKE: u8 = 3;
pub const CLIFF: u8 = 4;
/// Under the foot of what dresses a domain.
pub const STATUE: u8 = 5;
/// Ground nobody ever walks.
pub fn barred(kind: u8) -> bool {
    matches!(kind, LAKE | CLIFF | STATUE)
}
pub const BROAD: u8 = 1;
pub const RESERVED: u8 = 2;
pub const FOUND: u8 = 4;
#[derive(Clone)]
pub struct Board {
    pub key: usize,
    pub n: usize,
    pub tiles: Vec<[u8; 4]>,
    pub corner: Vec<f32>,
    pub trees: Vec<P>,
    pub art: Vec<f32>,
    /// Per cell: 0, or the row in `layer.domains` + 1, with `RIM` on the border.
    zones: Vec<u8>,
}
impl Board {
    pub fn load(data: &std::path::Path, r: &Rules, key: usize) -> Option<Self> {
        let d = r.maps.get(key)?;
        if let Some(land) = &d.made {
            return Some(land.board.clone());
        }
        if !d.id.chars().all(|c| c.is_ascii_lowercase() || c == '_')
            || !matches!(d.n, 144 | 192 | 256 | 320 | 384 | 512)
        {
            return None;
        }
        let raw = std::fs::read(data.join(format!("{}.land", d.id))).ok()?;
        let n = d.n;
        let cells = n * n;
        let heights = (n + 1).pow(2);
        if d.trunks > cells || raw.len() != (cells + heights + 5 * d.trunks) * 4 {
            return None;
        }
        let (bytes, floats) = raw.split_at(4 * cells);
        let tiles = bytes.as_chunks::<4>().0.to_vec();
        let numbers =
            |bytes: &[u8]| bytes.as_chunks::<4>().0.iter().copied().map(f32::from_le_bytes).collect::<Vec<_>>();
        let corner = numbers(&floats[..heights * 4]);
        let art = numbers(&floats[heights * 4..]);
        if !corner.iter().all(|v| v.abs() <= 64.) || !art.iter().all(|v| v.is_finite()) {
            return None;
        }
        let trees: Vec<_> = art.as_chunks::<5>().0.iter().map(|a| P(a[0], a[1])).collect();
        if trees.iter().any(|p| !p.in_grid(n)) {
            return None;
        }
        let out = Board { key, n, tiles, corner, trees, art, zones: picture::zones(&d.layer.domains, n) };
        (out.found(d.home) && d.starts.iter().all(|&p| out.found(p))).then_some(out)
    }
    pub fn tile(&self, p: P) -> [u8; 4] {
        self.tiles[p.local(self.n)]
    }
    pub fn found(&self, p: P) -> bool {
        p.in_grid(self.n)
            && math::fract(p.0 - 0.5) == 0.
            && math::fract(p.1 - 0.5) == 0.
            && self.tile(p)[2] & FOUND != 0
    }
    pub fn sample(&self, p: P) -> f32 {
        let m = self.n + 1;
        let local = |v: f32| (v + self.n as f32 * 0.5).clamp(0., self.n as f32);
        let (x, z) = (local(p.0), local(p.1));
        let ix = (x as usize).min(self.n - 1);
        let iz = (z as usize).min(self.n - 1);
        let (a, b) = (x - ix as f32, z - iz as f32);
        let i = iz * m + ix;
        let h = &self.corner;
        (h[i] + (h[i + 1] - h[i]) * a) * (1. - b) + (h[i + m] + (h[i + m + 1] - h[i + m]) * a) * b
    }
    pub(crate) fn domain_cell(&self, p: P) -> bool {
        self.zones[p.local(self.n)] != 0
    }
    pub fn buildable(&self, i: usize, h: f32) -> bool {
        let p = P::center(i);
        if !p.in_grid(self.n) || self.tile(p)[2] & RESERVED != 0 {
            return false;
        }
        let j = p.local(self.n);
        let m = self.n + 1;
        let o = j + j / self.n;
        [o, o + 1, o + m, o + m + 1].iter().all(|k| self.corner[*k] == h)
    }
}
impl P {
    pub fn in_grid(self, n: usize) -> bool {
        self.0.abs().max(self.1.abs()) < n as f32 * 0.5 && self.0.is_finite() && self.1.is_finite()
    }
    pub fn local(self, n: usize) -> usize {
        let index = |x: f32| ((x + n as f32 * 0.5) as usize).min(n - 1);
        index(self.0) + n * index(self.1)
    }
    pub fn from_tile(i: usize, n: usize) -> Self {
        let x = 0.5 - n as f32 * 0.5;
        Self((i % n) as f32 + x, (i / n) as f32 + x)
    }
}
impl State {
    pub fn width(&self) -> usize {
        self.trip.map_or(ARENA, |v| v.n)
    }
    pub fn inside(&self, p: P) -> bool {
        p.in_grid(self.width())
    }
    pub fn weather(&self, r: &Rules) -> Weather {
        let mut weather = r.region.weather[self.trip.map_or(0, |v| v.sky)];
        if self.land.vigil.is_some_and(|n| n.blizzard) {
            let [speed, vision] = r.dispatch.blizzard;
            weather.z_spd *= speed;
            weather.sight *= vision;
        }
        weather
    }
    pub fn centre(&self) -> P {
        self.base(self.acting).map_or_else(|| self.mode.slot(self.acting).spawn, |b| b.p)
    }
}
impl Sim {
    pub fn board_for(&self, r: &Rules, k: usize) -> Option<Board> {
        let data =
            if self.data.as_os_str().is_empty() { std::path::Path::new("out/data") } else { self.data.as_path() };
        Board::load(data, r, k)
    }
    pub fn water(&self, p: P) -> bool {
        wet(self.board.as_deref(), &self.terrain, p)
    }
    pub fn height(&self, p: P) -> f32 {
        if let Some(b) = &self.board {
            return b.sample(p);
        }
        flat_height(&self.terrain, p)
    }
}
pub fn wet(board: Option<&Board>, terrain: &[f32], p: P) -> bool {
    board.map_or_else(|| flat_height(terrain, p) < -0.45, |b| p.in_grid(b.n) && b.tile(p)[0] == LAKE)
}
pub(crate) fn flat_height(terrain: &[f32], p: P) -> f32 {
    let index = |a: f32| math::round(160. + a).clamp(0., 320.) as usize;
    terrain.get(index(p.0) + index(p.1) * 321).copied().unwrap_or_default()
}
