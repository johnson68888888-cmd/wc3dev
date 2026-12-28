//! Walls of light, as the client's domes want them: place, radius, yaw, half width, how far each stands, whose it is,
//! and the eight newest dents in it with their ages.
use super::*;
pub const MOST: usize = 6;
const DENTS: usize = 8;
pub type Wall = [f32; 8 + DENTS * 4];

pub fn draw(s: &mut Storm, stage: &Stage, step: u32, lag: f32) {
    let now = step as f32 * DT - lag;
    let list: Vec<Wall> = stage
        .wards
        .iter()
        .take(MOST)
        .map(|w| {
            let y = s.floor(w.p.0, w.p.1);
            let (from, until) = (w.from as f32 * DT, w.until as f32 * DT);
            let up = sat((now - from) / 0.25).min(sat((until - now) / 0.3));
            let mut row = [0.; 8 + DENTS * 4];
            row[..7].copy_from_slice(&[w.p.0, y, w.p.1, w.r, w.yaw, w.half, up]);
            // A tower's barrier stands over a town for minutes: faint, until something strikes it.
            row[7] = if w.half > 3. { 1. } else { 0. };
            row[8..].as_chunks_mut::<4>().0.fill([0., 1., 0., 9.]);
            let mut k = 0;
            for n in stage.notes.iter().filter(|n| n.kind == Sign::Dent) {
                let age = now - n.at as f32 * DT;
                if (0. ..=0.8).contains(&age) && n.path[0] == w.p.0 && n.path[2] == w.p.1 {
                    let q = 8 + k % DENTS * 4;
                    let high = n.y + s.floor(n.p.0, n.p.1) - y;
                    row[q..q + 4].copy_from_slice(&[(n.p.0 - w.p.0) / w.r, high / w.r, (n.p.1 - w.p.1) / w.r, age]);
                    k += 1
                }
            }
            row
        })
        .collect();
    s.court.walls = list
}
