//! A wall may connect two damaged stretches through an intact gate.
//! HUD quotes and the worker expand the same selection, including all the cells of a gate.
use super::*;
use crate::space::footprint;
use std::collections::{BTreeMap, BTreeSet};

fn wall(b: &Site) -> bool {
    matches!(b.k, Building::WOOD | Building::STONE | Building::GATE)
}
impl Sim {
    pub(crate) fn repairs<'a>(&'a self, r: &Rules, selection: Option<&BTreeSet<u32>>) -> Vec<&'a Site> {
        let own = || self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.hp > 0.);
        let needs = |b: &Site| self.repair_price(r, b).is_ok();
        let Some(ids) = selection else { return own().filter(|b| needs(b)).collect() };
        let mut jobs = Vec::new();
        let mut chosen = BTreeSet::new();
        let mut complete = BTreeSet::new();
        let mut walls = None;
        for first in own().filter(|b| ids.contains(&b.id) && b.ready()) {
            if !wall(first) {
                if needs(first) {
                    jobs.push(first)
                }
                continue;
            }
            if complete.contains(&first.id) {
                continue;
            }
            let by_id =
                walls.get_or_insert_with(|| own().filter(|b| wall(b)).map(|b| (b.id, b)).collect::<BTreeMap<_, _>>());
            let mut seen = BTreeSet::from([first.id]);
            let mut queue = vec![first];
            let mut head = 0;
            let mut damaged = 0;
            while head < queue.len() && damaged < r.build.wall_run {
                let b = queue[head];
                head += 1;
                if needs(b) {
                    damaged += 1;
                    if chosen.insert(b.id) {
                        jobs.push(b)
                    }
                }
                self.wall_neighbors(r, b, |id| {
                    if let Some(&next) = by_id.get(&id)
                        && seen.insert(id)
                    {
                        queue.push(next)
                    }
                });
            }
            if head == queue.len() {
                complete.extend(seen)
            }
        }
        jobs
    }
    fn wall_neighbors(&self, r: &Rules, b: &Site, mut visit: impl FnMut(u32)) {
        for c in footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
            let p = P::center(c);
            for (dx, dz) in [(1., 0.), (-1., 0.), (0., 1.), (0., -1.)] {
                let id = self.field.cells[p.offset(dx, dz).cell()];
                visit(id)
            }
        }
    }
    pub(crate) fn repair_list(&self, r: &Rules, ids: &[u32], all: bool) -> Vec<u32> {
        let selected = (!all).then(|| ids.iter().copied().collect());
        let mut jobs = self.repairs(r, selected.as_ref());
        let ratio = |b: &Site| b.hp / b.max_hp(r, &self.s.seats[b.seat].tech);
        jobs.sort_by(|a, b| ratio(a).total_cmp(&ratio(b)));
        jobs.iter().map(|b| b.id).collect()
    }
}
