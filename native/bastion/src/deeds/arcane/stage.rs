//! Visible spell traces, marks and poses in court draw order.
use super::*;
/// What the picture needs of one of them at one step.
#[derive(Clone)]
pub struct Stance {
    pub id: u32,
    pub k: UnitKind,
    pub p: P,
    pub prev: P,
    pub yaw: f32,
    pub act: Option<Verse>,
    pub t: f32,
    pub aim: P,
    pub picks: Vec<f32>,
    pub lights: u32,
    pub dealt: u32,
    /// Seconds an image has been there, and has left.
    pub ghost: Option<(f32, f32)>,
    pub trio: Option<Trio>,
    pub shielded: bool,
    pub row: [f32; 16],
    /// Seconds since it fell, below 0 while it lives.
    pub fell: f32,
}
impl Stance {
    /// Whether she is not drawn with her kind: nobody sees her, or two shapes of her share one place.
    pub fn apart(&self) -> bool {
        match self.act {
            _ if self.fell >= 0. => false,
            Some(Verse::Flash) => (moment::GONE..moment::BACK).contains(&self.t),
            Some(act) => act.turning(),
            None => false,
        }
    }
}
#[derive(Clone, Default)]
pub struct Stage {
    pub stances: Vec<Stance>,
    pub notes: Vec<Note>,
    pub shots: Vec<Flown>,
    pub strips: Vec<Strip>,
    pub wards: Vec<Ward>,
    pub spires: Vec<Spire>,
    /// Cards that lie face down and wait.
    pub traps: Vec<P>,
    /// Bodies a sign hangs on: x, height above the ground, z.
    pub bodies: BTreeMap<u32, [f32; 3]>,
    /// Who carries frost, and who the arbiter's seals: place, height, how wide, how many.
    pub frost: Vec<(P, f32, f32)>,
    pub seals: Vec<(P, f32, f32, u32)>,
    /// Who carries embers: place, height, how many.
    pub embers: Vec<(P, f32, u32)>,
}
impl Stage {
    pub fn quiet(&self) -> bool {
        self.stances.is_empty()
            && self.notes.is_empty()
            && self.shots.is_empty()
            && self.strips.is_empty()
            && self.spires.is_empty()
    }
}
impl Realm {
    fn mage(&self, id: u32) -> Option<&Mage> {
        place(&self.mages, id, |m| m.id).map(|i| &self.mages[i])
    }
}
impl State {
    pub(in crate::deeds) fn mage_pose(&self, r: &Rules, u: &Body) -> Option<(f32, f32)> {
        let m = self.realm.mage(u.id)?;
        let c = r.arcane.mage(u.k)?.clip(m.act?);
        let at = |t: f32| c.base + (c.frames - 1.) * (t / c.seconds).clamp(0., 1.);
        Some((at(m.t), at(m.t) - at(m.was.min(m.t))))
    }
    pub(in crate::deeds) fn court(&self, r: &Rules, out: &mut Stage) {
        let w = &self.realm;
        let lit = |p: P| self.visible(p);
        out.notes.clear();
        out.notes.extend(w.notes.iter().filter(|n| lit(n.p)).cloned());
        out.shots.clear();
        out.shots.extend(w.shots.iter().filter(|s| lit(P(s.p[0], s.p[2]))).cloned());
        out.strips.clear();
        out.strips.extend(w.strips.iter().filter(|s| lit(s.p)).cloned());
        out.traps.clear();
        out.traps.extend(w.due.iter().filter(|d| d.deed == Fate::TrapWait).map(|d| d.p));
        out.wards.clear();
        out.wards.extend(w.wards.iter().filter(|s| lit(s.p)));
        out.spires.clear();
        out.spires.extend(w.spires.iter().filter(|s| lit(s.p)).cloned());
        out.bodies.clear();
        out.frost.clear();
        out.seals.clear();
        out.embers.clear();
        out.stances.clear();
        if w.fresh() {
            return;
        }
        let mut attach = |id: f32| {
            if let Some(u) = self.visible_body(id as u32) {
                out.bodies.insert(u.id, [u.pos.0, r.units[u.k].height * 0.5, u.pos.1]);
            }
        };
        for n in &out.notes {
            match n.kind {
                Sign::Cage => n.path.first().copied().into_iter().for_each(&mut attach),
                Sign::Sprung => n.path.as_chunks::<4>().0.iter().for_each(|q| attach(q[3])),
                Sign::Ray | Sign::Hymn => n.path.get(3).copied().into_iter().for_each(&mut attach),
                _ => {}
            }
        }
        self.court_marks(r, out);
        for u in self.units.iter().filter(|u| r.arcane.mage(u.k).is_some() && lit(u.pos)) {
            self.court_stance(out, u)
        }
    }
    fn court_marks(&self, r: &Rules, out: &mut Stage) {
        let w = &self.realm;
        self.visible_marks(&w.frost, |u, &until| {
            if until > self.step {
                let d = &r.units[u.k];
                out.frost.push((u.pos, d.height, d.body))
            }
        });
        self.visible_marks(&w.seals, |u, &(n, until)| {
            if until > self.step {
                let d = &r.units[u.k];
                out.seals.push((u.pos, d.height, d.body, n))
            }
        });
        self.visible_marks(&w.embers, |u, &(n, until)| {
            if until > self.step {
                out.embers.push((u.pos, r.units[u.k].height, n))
            }
        })
    }
    fn court_stance(&self, out: &mut Stage, u: &Body) {
        let m = self.realm.mage(u.id);
        out.stances.push(Stance {
            id: u.id,
            k: u.k,
            p: u.pos,
            prev: u.prev,
            yaw: u.yaw,
            act: m.and_then(|m| m.act),
            t: m.map_or(0., |m| m.t),
            aim: m.map_or(u.pos, |m| m.aim),
            picks: m.map_or(vec![], |m| m.picks.clone()),
            lights: m.map_or(0, |m| m.lights),
            dealt: m.map_or(0, |m| m.dealt),
            ghost: m
                .and_then(|m| m.ghost)
                .map(|g| (self.seconds(g.from), (g.until - self.step.min(g.until)) as f32 * DT)),
            trio: m.and_then(|m| m.trio.clone()),
            shielded: m.is_some_and(|m| m.shield_end > self.step) && u.condition.guard > 0.,
            row: [0.; 16],
            fell: if u.alive() { -1. } else { u.age as f32 * DT },
        })
    }
}
