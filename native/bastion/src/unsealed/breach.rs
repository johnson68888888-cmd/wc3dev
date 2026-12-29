//! Destruction of the hive brings all unstarted waves forward. A batch
//! records progress, not a copy of every body. Save and restore preserve the
//! interleaving, even when the field has room for only one more fighter.
use super::*;

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Ruin {
    p: P,
    groups: Vec<Group>,
}
#[derive(Clone, Serialize, Deserialize)]
struct Group {
    number: u32,
    kind: Option<UnitKind>,
    total: u32,
    sent: u32,
    offset: u32,
}
impl Ruin {
    pub(super) fn waiting(&self) -> u64 {
        self.groups.iter().map(|g| u64::from(g.total - g.sent)).sum()
    }
    fn add(&mut self, number: u32, kind: Option<UnitKind>, total: u32, offset: u32) {
        if total > 0 {
            self.groups.push(Group { number, kind, total, sent: 0, offset });
        }
    }
    fn next(&mut self) -> Option<(u32, Option<UnitKind>, u32)> {
        let (j, q) = self.groups.iter_mut().enumerate().min_by(|(_, a), (_, b)| {
            (u64::from(a.sent) * u64::from(b.total)).cmp(&(u64::from(b.sent) * u64::from(a.total)))
        })?;
        let pair = (q.number, q.kind, q.offset + q.sent);
        q.sent += 1;
        if q.sent >= q.total {
            self.groups.remove(j);
        }
        Some(pair)
    }
    pub(super) fn valid(&self, s: &State, r: &Rules) -> bool {
        s.difficulty >= HELL
            && !s.endless(r)
            && s.inside(self.p)
            && self.groups.len() <= 4 * r.unsealed.hell.waves as usize
            && self.groups.iter().all(|g| {
                g.number <= r.unsealed.hell.waves
                    && g.sent < g.total
                    && g.total.saturating_add(g.offset) <= MAX_BODIES as u32
                    && g.kind.is_none_or(|k| g.offset == 0 && matches!(k, ELITE | SPITTER | CHAMPION))
            })
    }
}
impl Sim {
    pub(crate) fn hell_breach(&mut self, r: &Rules, id: SeatId, p: P) {
        let Some(i) = self.s.mode.waves.iter().position(|a| a.seat == id) else { return };
        let last = r.unsealed.hell.waves;
        let w = &self.s.waves[i];
        if w.throne.ruin.is_some() {
            return;
        }
        let out = self.breach_groups(r, i, p, last);
        let w = &mut self.s.waves[i];
        w.number = last;
        w.count = out.groups.iter().map(|q| q.total).sum::<u32>().min(MAX_BODIES as u32);
        w.remaining = 0;
        w.start = self.s.step;
        w.extra.clear();
        w.throne.waiting.clear();
        w.king_at = 0;
        w.throne.ruin = Some(Box::new(out));
        if let Some(c) = self.s.seats[id].colony.as_mut() {
            c.release_all(self.s.step);
        }
        self.s.final_assault(r, id);
        for u in &mut self.s.units {
            if u.seat == id && u.camp == 0 {
                u.hold = false;
            }
        }
        self.s.emit(Event::Wave(last));
        // The old footprint can be used as soon as the heap comes down.
        self.field.rebuild(&self.s, r);
        self.release_pair(r, i, p);
        // A breach skips the intervening dawn. Finish the previous vigil
        // before publishing this step or accepting a save.
        self.night_events(r);
    }
    fn breach_groups(&self, r: &Rules, i: usize, p: P, last: u32) -> Ruin {
        let w = &self.s.waves[i];
        let mut out = Ruin { p, groups: vec![] };
        for a in &w.throne.waiting {
            out.add(a.number, None, a.remaining, a.sent);
            for k in [ELITE, SPITTER, CHAMPION] {
                out.add(a.number, Some(k), a.extra.iter().filter(|&&e| e == k).count() as u32, 0);
            }
        }
        out.add(w.number, None, w.remaining, w.count - w.remaining);
        let elite = [ELITE, SPITTER, CHAMPION];
        for k in elite {
            out.add(w.number, Some(k), w.extra.iter().filter(|e| e.1 == k).count() as u32, 0);
        }
        for n in w.number + 1..=last {
            let count = self.wave_size(r, i, n);
            out.add(n, None, count, 0);
            for (k, total) in elite.into_iter().zip(self.reinforcements(r, n, count, self.s.factor(r, i))) {
                out.add(n, Some(k), total, 0)
            }
        }
        out
    }
    fn release_pair(&mut self, r: &Rules, i: usize, p: P) -> bool {
        let w = &self.s.waves[i].throne;
        let a = w.king == 0;
        let b = w.father == 0;
        if self.s.units.len() + usize::from(a) + usize::from(b) > MAX_BODIES {
            return false;
        }
        let places = [p.offset(-1.5, 0.5), p.offset(1.5, 0.5)];
        let pos = |p| self.field.opening_if(p, |q| self.s.inside(q));
        let x = pos(places[0]);
        let y = self.field.opening_if(places[1], |q| self.s.inside(q) && (!a || x != Some(q)));
        if a && x.is_none() || b && y.is_none() {
            return false;
        }
        if a {
            self.s.enthrone(r, i, false, x.unwrap());
        }
        if b {
            self.s.enthrone(r, i, true, y.unwrap());
        }
        true
    }
    pub(crate) fn release_breach(&mut self, r: &Rules, i: usize) {
        let mut ruin = self.s.waves[i].throne.ruin.take().unwrap();
        if self.release_pair(r, i, ruin.p) {
            for _ in 0..r.unsealed.hell.breach_per_step {
                if self.s.units.len() >= MAX_BODIES {
                    break;
                }
                let Some((n, k, sent)) = ruin.next() else { return };
                self.arrive_wave(r, i, k.or_else(|| self.column_unit(r, n, sent)), n);
            }
            if ruin.groups.is_empty() {
                return;
            }
        }
        self.s.waves[i].throne.ruin = Some(ruin);
    }
}
