//! Where a wall can stand: round a nest on open ground, round it between water, cliffs and woods, or before it.
use super::line::*;
use super::*;
use crate::world::RESERVED;

impl Sim {
    fn foe(&self, c: &Colony) -> Option<P> {
        let s = &self.s;
        c.objective.or_else(|| s.alive_cities().find(|&p| s.enemy(p)).map(|p| s.mode.slot(p).spawn))
    }
    /// Free ground that is on the way to somewhere.
    fn bare(&self, p: P) -> bool {
        let i = p.cell();
        self.s.inside(p) && self.field.cells[i] == 0 && self.field.dist[i] != u16::MAX
    }
    /// The ground could take a piece here, whoever stands on it now.
    pub(super) fn founds(&self, r: &Rules, o: &Piece) -> bool {
        let Some(board) = &self.board else { return false };
        let h = board.sample(o.p);
        self.s.inside(o.p) && o.cells(r).all(|i| self.field.cells[i] == 0 && board.buildable(i, h))
    }
    /// Nothing at all within a metre of the wall, all of it on one level.
    fn open_court(&self, core: P, reach: i32) -> bool {
        let Some(board) = &self.board else { return false };
        let h = board.sample(core.offset(reach as f32, reach as f32));
        let out = reach + 1;
        (-out..=out).flat_map(|x| (-out..=out).map(move |z| (x, z))).all(|(x, z)| {
            let far = x.abs().max(z.abs());
            let p = core.offset(x as f32, z as f32);
            far < reach - 1
                || self.bare(p) && board.tile(p)[2] & RESERVED == 0 && (far != reach || board.buildable(p.cell(), h))
        })
    }
    fn mouth(&self, r: &Rules, o: &Piece, line: &Line, ahead: i32) -> bool {
        let way = [-1, 1].iter().all(|s| (-1..=1).all(|k| self.bare(line.at(ahead + s, k))));
        way && self.founds(r, o)
    }
    /// Water, cliffs and trees close what the wall leaves open. No other building of the camp may straddle it.
    fn banked(&self, r: &Rules, line: &Line, court: &Court) -> bool {
        let reach = line.wing + 1;
        let gate = |ahead| Piece { k: B::MAW, p: line.at(ahead, 0), vertical: line.vertical };
        if ![0, -2 * reach].iter().all(|&a| self.mouth(r, &gate(a), line, a)) {
            return false;
        }
        let straddles = |b: &Site| {
            let (w, d) = r.buildings[b.k].dims(b.vertical);
            let half = w.max(d) as f32 * 0.5;
            let off = (b.p.0 - court.p.0).abs().max((b.p.1 - court.p.1).abs());
            off < reach as f32 + half + 2. && (nest(b.k) || off + half + 2. > reach as f32)
        };
        !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.hp > 0. && b.id != court.nest && straddles(b))
            && (0..YARD)
                .flat_map(|k| line.outline(k, &r.outworks.wall))
                .all(|o| o.k == B::MAW || self.s.inside(o.p) && (self.field.wild(o.p.cell()) || self.founds(r, &o)))
    }
    /// The ground before the gate is wide, level and bare.
    fn open_yard(&self, r: &Rules, line: &Line) -> bool {
        let Some(board) = &self.board else { return false };
        let w = &r.outworks.wall;
        let h = board.sample(line.at(w.apron, 0));
        (1..=w.apron + 1).flat_map(|d| (-w.bastion - 1..=w.bastion + 1).map(move |k| (d, k))).all(|(d, k)| {
            let p = line.at(d, k);
            self.bare(p) && board.buildable(p.cell(), h)
        })
    }
    fn on_grown_soil(&self, r: &Rules, c: &Colony, line: &Line) -> bool {
        let sides = (0..line.sides()).flat_map(|k| line.pieces(k, &r.outworks.wall, &self.field));
        sides.into_iter().all(|o| c.will_rot(o.p))
    }
    /// The first court that fits round a nest, the open ones before those that lean on the land.
    pub(super) fn choose_court(&self, r: &Rules, c: &Colony, b: &Site) -> Option<Line> {
        let (w, goal) = (&r.outworks.wall, self.foe(c)?);
        let width = r.buildings[b.k].width;
        let shifts: &[f32] = if width % 2 == 0 { &[-0.5, 0.5] } else { &[0.] };
        let spots = || shifts.iter().flat_map(|&x| shifts.iter().map(move |&z| (x, z)));
        for (list, banked) in [(&w.court, false), (&w.bank, true)] {
            for &reach in list.iter().filter(|n| **n * 2 >= width + 4) {
                for (x, z) in spots() {
                    let mut line = Line::round(b.id, b.p.offset(x, z), goal, reach);
                    let court = line.court?;
                    let fits = if banked { self.banked(r, &line, &court) } else { self.open_court(court.p, reach) };
                    let sound = |line: &Line| self.on_grown_soil(r, c, line) && line.keeps_ways(r, &self.field);
                    if !fits || !sound(&line) {
                        continue;
                    }
                    line.yard = self.open_yard(r, &line);
                    line.yard = line.yard && sound(&line);
                    return Some(line);
                }
            }
        }
        None
    }
    /// A gate between two lengths of wall before a nest. The places tried move on with every look.
    pub(super) fn choose_front(&self, r: &Rules, c: &Colony, b: &Site, turn: usize) -> Option<Line> {
        let (w, goal) = (&r.outworks.wall, self.foe(c)?);
        let wing = w.wing[r.horde_tier(self.s.difficulty)];
        (0..w.tries).find_map(|k| {
            let n = w.distance.len();
            let aside = (((turn + k / n) % 7) as i32 - 3) * 2;
            let mut line = Line::facing(b.p, goal, w.distance[k % n], wing);
            let p = line.at(0, aside);
            line.p = P(math::floor(p.0) + 0.5, math::floor(p.1) + 0.5);
            let rim = (-1..=1).flat_map(|d| (-wing - 2..=wing + 2).map(move |j| (d, j)));
            let bare = rim.into_iter().all(|(d, j)| self.bare(line.at(d, j)));
            let level = bare && line.outline(0, w).iter().all(|o| self.founds(r, o));
            (level && self.on_grown_soil(r, c, &line) && line.keeps_ways(r, &self.field)).then_some(line)
        })
    }
}
