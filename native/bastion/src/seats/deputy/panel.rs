//! Add control information to the normal selection pass. The HUD never scans hidden combatants.
use super::*;
use serde_json::{Value, json};
#[derive(Default)]
pub(crate) struct Marked {
    troops: Vec<u32>,
    sites: Vec<u32>,
    medics: Vec<u32>,
    disabled: bool,
    manual: usize,
}
impl Marked {
    pub(crate) fn include(&mut self, s: &State, r: &Rules, u: &Body) {
        if u.seat != s.acting {
            return;
        }
        let mind = &s.seats[s.acting].ai;
        if mind.deputy.enabled(if u.hero() { Domain::Hero } else { Domain::Army }) {
            self.troops.push(u.id);
            self.manual += usize::from(mind.held(u.id))
        }
        if r.units[u.k].skill == crate::rules::Skill::Heal {
            self.medics.push(u.id);
            self.disabled |= u.heal_off
        }
    }
    pub(crate) fn show(mut self, g: &Sim, r: &Rules) -> Value {
        let s = &g.s;
        let mind = &s.seats[s.acting].ai;
        let default = Control::default();
        let d = mind.control.as_deref().unwrap_or(&default);
        for &id in &g.ui.wards {
            if g.can_borrow(id, true) {
                self.sites.push(id);
                self.manual += usize::from(mind.held(id))
            }
        }
        let held = d
            .held
            .iter()
            .map(|(&id, h)| json!([id, h.remaining(r, d.delay, s.step).map(|v| v.div_ceil(HZ))]))
            .collect::<Vec<_>>();
        let (gold, wood) = mind.money(r);
        json!({"level":mind.level(),"tier":d.level,"delegated":d.delegated(s.step),
        "legends":s.seats[s.acting].record.run.items.get(crate::gear::ORANGE).copied().unwrap_or(0),
 "style":d.style,"keep":d.keep,"reserve":d.reserve,
        "gold":gold,"wood":wood,"delay":d.delay,"choose":d.choose,"pilot":mind.deputy.enabled(Domain::Hero),
        "held":held,"units":self.troops,"sites":self.sites,"manual":self.manual,
        "medics":self.medics,"healing":!self.disabled,"plans":d.plans,"reviewing":d.reviewing})
    }
}
