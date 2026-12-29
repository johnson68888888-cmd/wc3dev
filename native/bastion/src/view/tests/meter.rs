//! Count discontinuities on a 144 Hz timeline without rounding a simulation step to seven frames.
use super::*;
use picture::{Picture, angle};
use std::collections::VecDeque;

const FPS: u32 = 144;
#[derive(Default, Debug)]
pub(super) struct Counts {
    pub jumps: u32,
    pub boosted: u32,
    pub turns: u32,
    pub resets: u32,
    pub switches: u32,
    pub snaps: u32,
    pub slip: u32,
    pub contact: u32,
    pub early: u32,
    pub treadmill: u32,
    pub slope: u32,
    pub hits: u32,
    pub shots: u32,
    pub frames: u32,
    pub worst: f32,
}
impl Counts {
    pub fn fields(&self) -> [u32; 10] {
        [
            self.jumps,
            self.turns,
            self.resets,
            self.switches,
            self.snaps,
            self.slip,
            self.contact,
            self.early,
            self.treadmill,
            self.slope,
        ]
    }
}
#[derive(Default)]
pub(super) struct Meter {
    frame: u32,
    last: Option<Picture>,
    last_change: Option<u32>,
    sign: f32,
    turns: VecDeque<u32>,
    pub score: Counts,
}
impl Meter {
    pub fn start(&mut self) {
        self.frame = 0;
        self.last = None;
        self.last_change = None;
        self.sign = 0.;
        self.turns.clear()
    }
    pub fn step(&mut self, g: &Sim, r: &Rules, u: &Body, v: &View, route: bool) {
        let Some(end) = Picture::read(g, r, u, v, 0.) else {
            self.last = None;
            return;
        };
        self.score.contact(g, r, u, v, end);
        let limit = r.units[u.k].speed;
        let speed = if g.s.teams.guided(u.seat) { g.stats(r, u).speed * g.s.weather(r).s_spd } else { limit };
        while self.frame * HZ < g.s.step * FPS {
            let gap = g.s.step * FPS - self.frame * HZ;
            self.frame += 1;
            if gap > FPS {
                continue;
            }
            let p = Picture::read(g, r, u, v, gap as f32 / FPS as f32).unwrap();
            assert!([p.p.0, p.p.1, p.y, p.yaw, p.key, p.from, p.blend].iter().all(|n| n.is_finite()));
            self.score.frames += 1;
            if route {
                let error = (p.y - g.height(p.p)).abs();
                self.score.worst = self.score.worst.max(error);
                self.score.slope += u32::from(error > 0.01);
            }
            if let Some(prev) = self.last {
                self.change(prev, p, crate::strike::contact(r, u.k));
                self.turn(angle(p.yaw - prev.yaw));
                let distance = p.p.dist2(prev.p).sqrt();
                // Crowd pressure can add 9 cm on each axis per step. Dashes own a separate speed.
                let push = if g.s.units.len() > 1 { 0.09 * 2_f32.sqrt() / DT } else { 0. };
                if p.clip < 4 && prev.clip < 4 && distance > (limit + push) / FPS as f32 + 0.001 {
                    self.score.jumps += 1;
                    self.score.boosted += u32::from(distance <= (speed + push) / FPS as f32 + 0.001);
                }
                if p.clip == 0 && prev.clip == 0 && p.blend == 0. && prev.blend == 0. {
                    self.stride(p, prev, distance, r.units[u.k].stride);
                }
            }
            self.last = Some(p)
        }
    }
    fn change(&mut self, prev: Picture, p: Picture, hit: f32) {
        let attack = p.clip == 1 && prev.clip == 1;
        if attack && p.key < prev.key - 0.25 && prev.key < 20. + 19. * hit {
            self.score.resets += 1;
        }
        if p.clip != prev.clip || attack && p.key < prev.key - 9. {
            if self.last_change.is_some_and(|at| self.frame - at < FPS / 4) {
                self.score.switches += 1;
            }
            self.last_change = Some(self.frame);
            self.score.snaps += u32::from(p.blend == 0.);
        }
    }
    fn turn(&mut self, delta: f32) {
        if delta.abs() < 0.5_f32.to_radians() {
            return;
        }
        if self.sign * delta < 0. {
            self.turns.retain(|t| self.frame - *t < FPS);
            self.turns.push_back(self.frame);
            self.score.turns += u32::from(self.turns.len() > 3);
        }
        self.sign = delta.signum();
    }
    fn stride(&mut self, p: Picture, prev: Picture, distance: f32, stride: f32) {
        let mut change = (p.key - prev.key) / p.cycle;
        if change < -0.5 {
            change += 1.;
        }
        let feet = change * stride;
        if distance < 0.0001 {
            self.score.treadmill += u32::from(feet.abs() > 0.002);
        } else if (feet - distance).abs() > 0.002_f32.max(distance * 0.25) {
            self.score.slip += 1;
        }
    }
}
