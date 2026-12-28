//! The worker attaches a small report on inventory changes and at the end of a game. No profile data goes into a save.
use super::*;
use defs::Target;

pub(crate) struct Ledger {
    pub seen: Vec<String>,
    pub(super) finished: Option<ResultRow>,
}
pub(super) struct ResultRow {
    pub shards: u64,
    pub vault: Vec<Option<Gear>>,
    pub trial: u8,
    pub eligible: bool,
    pub milestones: Vec<String>,
    pub nights: u32,
    pub boss: bool,
    pub kills: u32,
    pub win: bool,
    pub delegated: bool,
}
impl Gear {
    fn entry(&self, r: &Rules) -> Option<String> {
        let d = &r.stores;
        if let Some(key) = self.leg {
            return Some(format!("leg:{}", d.legends[key].key));
        }
        if let Some((set, i)) = self.set {
            return Some(format!("set:{}:{i}", d.sets[set].key));
        }
        if self.grow.is_some() {
            return Some("blade".into());
        }
        self.art.map(|k| d.artifacts[k].codex_id.clone())
    }
}
impl Ledger {
    pub(crate) fn read(s: &State, r: &Rules) -> Option<Self> {
        if !s.earns(r) || s.seats.0.is_empty() || s.mode.viewer() != s.acting {
            return None;
        }
        let seen = s.seats[s.acting].kit.slots.iter().flatten().filter_map(|g| g.entry(r)).collect();
        let finished = (s.end != 0).then(|| ResultRow::tally(s, r));
        Some(Self { seen, finished })
    }
}
impl ResultRow {
    fn tally(s: &State, r: &Rules) -> Self {
        let me = &s.seats[s.acting];
        let win = s.end == 1;
        let a = &r.legacy;
        let nights = if win { r.waves } else { s.phase().number.saturating_sub(1) };
        let base = u64::from(nights) * a.per_night
            + u64::from(me.kills / a.kills) * a.per_kills
            + u64::from(s.journey.king) * a.boss
            + u64::from(win) * a.win;
        let trial = s.journey.tier;
        let shards = crate::math::double::round(base as f64 * (1. + a.trials.shards * f64::from(trial))) as u64;
        let legendary = me.record.run.items.get(crate::gear::ORANGE).copied().unwrap_or(0);
        let delegated = me.ai.control.as_ref().is_some_and(|c| c.delegated(s.step));
        let milestones = a
            .achievements
            .iter()
            .filter(|v| {
                !delegated
                    && match v.kind {
                        Target::Win => win,
                        Target::WinDiff => win && s.difficulty >= r.levels[v.n as usize].v,
                        Target::Finale => {
                            win && s.journey.rewound > 0
                                && !r.preset.endless
                                && s.difficulty >= r.levels[v.n as usize].v
                        }
                        Target::Kills => me.kills >= v.n,
                        Target::NoLoss => win && me.record.run.lost == 0,
                        Target::Legendary => legendary >= v.n,
                    }
            })
            .map(|v| v.id.clone())
            .collect();
        let vault = me.kit.slots.iter().map(|s| s.as_ref().and_then(|g| g.vault_copy(r))).collect();
        let eligible = win && s.difficulty >= a.trials.from_diff;
        Self {
            vault,
            eligible,
            shards,
            trial,
            milestones,
            win,
            nights,
            kills: me.kills,
            boss: s.journey.king,
            delegated,
        }
    }
}
