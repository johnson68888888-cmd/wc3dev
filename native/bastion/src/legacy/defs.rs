//! The shard economy, talents, trial thresholds, gallery payouts and milestone predicates share one table.
use super::*;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ruleset {
    pub per_night: u64,
    pub kills: u32,
    pub per_kills: u64,
    pub boss: u64,
    pub win: u64,
    pub vault_slots: usize,
    pub vault_lv: u8,
    pub ranger_row: f32,
    pub tree: [Node; 5],
    pub trials: Trials,
    pub achievements: Vec<Milestone>,
    pub codex: Codex,
}

#[derive(Deserialize)]
pub struct Codex {
    pub reward: u64,
}

#[derive(Deserialize)]
pub struct Node {
    pub key: String,
    pub per: f32,
    pub cost: Vec<u64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Trials {
    pub max: u8,
    pub hp: f32,
    pub shards: f64,
    pub lv_cap: u8,
    pub from_diff: f32,
    pub dark: Scale,
    pub runners: Advance,
    pub elites: Scale,
    pub rush: Scale,
    pub king: Scale,
}
#[derive(Deserialize)]
pub struct Scale {
    pub at: u8,
    pub mul: f32,
}
impl Scale {
    pub fn at(&self, tier: u8) -> f32 {
        if tier >= self.at { self.mul } else { 1. }
    }
}
#[derive(Deserialize)]
pub struct Advance {
    pub at: u8,
    pub add: f32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Target {
    Win,
    WinDiff,
    Finale,
    Kills,
    NoLoss,
    Legendary,
}
#[derive(Deserialize)]
pub struct Milestone {
    pub id: String,
    pub kind: Target,
    pub n: u32,
}

impl Ruleset {
    pub(super) fn valid_levels(&self, levels: &Tree) -> bool {
        self.tree.iter().zip(levels).all(|(node, n)| *n as usize <= node.cost.len())
    }
    pub fn valid(&self, r: &Rules) -> bool {
        let t = &self.trials;
        let mut ids = std::collections::HashSet::new();
        r.stores.affixes.iter().all(|a| a.step.is_finite() && a.step > 0.)
            && r.stores.roll.lv_base > 0.
            && r.stores.roll.lv_step >= 0.
            && self.kills > 0
            && [self.per_night, self.per_kills, self.boss, self.win, self.codex.reward]
                .into_iter()
                .all(|n| n <= 1_000_000)
            && (1..=32).contains(&self.vault_slots)
            && (1..=r.stores.loot.lv_max).contains(&self.vault_lv)
            && (0. ..=50.).contains(&self.ranger_row)
            && self.tree.iter().zip(["gold", "wood", "heroHp", "heroDmg", "rangers"]).all(|(n, k)| {
                n.key == k
                    && (0. ..=1000.).contains(&n.per)
                    && (1..=64).contains(&n.cost.len())
                    && n.cost.iter().all(|c| (1..=1_000_000).contains(c))
            })
            && self.tree[4].per * self.tree[4].cost.len() as f32 <= 32.
            && (1..=32).contains(&t.max)
            && (r.stores.loot.lv_max..=100).contains(&t.lv_cap)
            && (0. ..=10.).contains(&t.hp)
            && (0. ..=10.).contains(&t.shards)
            && (0. ..=10.).contains(&t.from_diff)
            && (1..=t.max).contains(&t.runners.at)
            && (0. ..=1.).contains(&t.runners.add)
            && [&t.dark, &t.king, &t.elites, &t.rush]
                .iter()
                .all(|n| (1..=t.max).contains(&n.at) && (0.01..=10.).contains(&n.mul))
            && self.achievements.iter().all(|a| {
                !a.id.is_empty()
                    && ids.insert(&a.id)
                    && (!matches!(a.kind, Target::WinDiff | Target::Finale) || (a.n as usize) < r.levels.len())
            })
    }
}
