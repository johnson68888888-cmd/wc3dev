//! Persistent profile for the launcher. The simulation can publish facts and consume a step-zero order,
//! but it has no access to the vault, its file, or a later choice made in the launcher.
mod rewards;
use super::*;
use crate::{Catalog, Session, worker::Stream};
use serde_json::{Value, json};
use std::{collections::BTreeSet, path::PathBuf};

const VERSION: u8 = 1;
fn version() -> u8 {
    VERSION
}
type Answer = Result<(), &'static str>;

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Profile {
    #[serde(default = "version")]
    version: u8,
    #[serde(default)]
    shards: u64,
    #[serde(default)]
    vault: Vec<Gear>,
    #[serde(default)]
    tree: Tree,
    #[serde(default)]
    trial: u8,
    #[serde(default)]
    codex: BTreeSet<String>,
    #[serde(default)]
    paid: BTreeSet<String>,
    #[serde(default)]
    ach: BTreeSet<String>,
}

impl Profile {
    fn parse(r: &Rules, data: &str) -> Result<Self, &'static str> {
        let mut p: Self = serde_json::from_str(data).map_err(|_| "传承档案无法读取")?;
        if p.version != VERSION
            || p.shards > 1_000_000_000_000_000
            || p.vault.len() > r.legacy.vault_slots
            || p.trial > r.legacy.trials.max
            || !r.legacy.valid_levels(&p.tree)
            || p.vault.iter().any(|g| !g.valid_heir(r))
        {
            return Err("传承档案与当前规则不符");
        }
        if p.ach.remove("first") {
            p.ach.insert("firstWin".into());
        }
        let pages = pages(r);
        p.paid.retain(|k| pages.iter().any(|(page, _)| k == page));
        p.ach.retain(|key| r.legacy.achievements.iter().any(|a| a.id == *key));
        p.codex.retain(|key| pages.iter().any(|(_, page)| page.contains(key)));
        Ok(p)
    }
    fn collect(&mut self, r: &Rules, ledger: &Ledger) {
        let old = self.codex.len();
        self.codex.extend(ledger.seen.iter().cloned());
        if old != self.codex.len() {
            for (name, page) in pages(r) {
                if !page.is_empty() && page.iter().all(|id| self.codex.contains(id)) && self.paid.insert(name.into()) {
                    self.shards += r.legacy.codex.reward;
                }
            }
        }
    }
}
fn pages(r: &Rules) -> [(&'static str, Vec<String>); 3] {
    let d = &r.stores;
    let legends = d.legends.iter().map(|a| format!("leg:{}", a.key)).collect();
    let sets = d.sets.iter().flat_map(|s| (0..s.pieces.len()).map(|i| format!("set:{}:{i}", s.key))).collect();
    let special = std::iter::once("blade".into()).chain(d.artifacts.iter().map(|a| a.codex_id.clone())).collect();
    [("legend", legends), ("set", sets), ("special", special)]
}

#[derive(Clone, Default, Serialize)]
struct Selection {
    carry: Option<usize>,
    pure: bool,
    trial: u8,
}

#[derive(Clone, Serialize)]
struct Reward {
    shards: u64,
    unlocked: Option<u8>,
    stored: Option<usize>,
    eligible: Vec<usize>,
    nights: u32,
    kills: u32,
    boss: bool,
    win: bool,
    trial: u8,
    delegated: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "snake_case", tag = "action", deny_unknown_fields)]
enum Request {
    Open { path: PathBuf },
    Import { data: String },
    Begin,
    Show,
    Collect,
    Settle,
    Trial { tier: u8 },
    Pure { on: bool },
    Pick { slot: Option<usize> },
    Buy { node: usize },
    Store { slot: usize, replace: Option<usize> },
    Drop { slot: usize },
}

#[derive(Default, Clone)]
pub struct Archive {
    path: Option<PathBuf>,
    profile: Profile,
    selection: Selection,
    reward: Option<Reward>,
}

impl Archive {
    fn selection(&self) -> Start {
        let profile = &self.profile;
        let c = &self.selection;
        let gear = c.carry.and_then(|i| profile.vault.get(i)).filter(|_| !c.pure).cloned();
        Start { tree: if c.pure { [0; 5] } else { profile.tree }, gear, trial: c.trial.min(profile.trial) }
    }
    fn open_profile(&mut self, r: &Rules, path: PathBuf) -> Answer {
        let next = match std::fs::read_to_string(&path) {
            Ok(data) => Profile::parse(r, &data)?,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Profile { version: VERSION, ..Default::default() },
            _ => return Err("未能打开传承档案"),
        };
        *self = Self { path: Some(path), profile: next, ..Default::default() };
        Ok(())
    }
    fn apply(&mut self, r: &Rules, request: Request, ledger: Option<&Ledger>) -> Answer {
        let p = &mut self.profile;
        let choice = &mut self.selection;
        let d = &r.legacy;
        match request {
            Request::Open { path } => self.open_profile(r, path)?,
            Request::Import { data } => {
                *p = Profile::parse(r, &data)?;
                *choice = Selection::default();
            }
            Request::Begin => self.reward = None,
            Request::Show => (),
            Request::Collect => {
                if let Some(a) = ledger {
                    p.collect(r, a)
                }
            }
            Request::Settle => return self.settle(r, ledger),
            Request::Trial { tier } => {
                if tier > p.trial {
                    return Err("该试炼尚未解锁");
                }
                choice.trial = tier;
            }
            Request::Pure { on } => choice.pure = on,
            Request::Pick { slot } => {
                if slot.is_some_and(|i| i >= p.vault.len()) {
                    return Err("请重新选择传家宝");
                }
                choice.carry = slot;
            }
            Request::Buy { node } => {
                let n = d.tree.get(node).ok_or("没有这项天赋")?;
                let cost = n.cost.get(p.tree[node] as usize).ok_or("已满级")?;
                p.shards = p.shards.checked_sub(*cost).ok_or("碎片不足")?;
                p.tree[node] += 1;
            }
            Request::Store { slot, replace } => return self.store_reward(r, ledger, slot, replace),
            Request::Drop { slot } => {
                if slot >= p.vault.len() {
                    return Err("没有这件传家宝");
                }
                p.vault.remove(slot);
                choice.carry =
                    choice.carry.and_then(|i| if i == slot { None } else { Some(i - usize::from(i > slot)) });
            }
        }
        Ok(())
    }
    fn transact(&mut self, r: &Rules, req: Request, ledger: Option<&Ledger>) -> Answer {
        let open = matches!(req, Request::Open { .. });
        if !open && self.path.is_none() {
            return Err("请先读取传承档案");
        }
        let before = serde_json::to_string(&self.profile).unwrap();
        let mut next = self.clone();
        next.apply(r, req, ledger)?;
        if !open {
            let after = serde_json::to_string(&next.profile).unwrap();
            if before != after {
                crate::worker::persist(next.path.as_ref().unwrap(), None, &after)?;
            }
        }
        *self = next;
        Ok(())
    }
    fn panel(&self, r: &Rules, begin: bool) -> Value {
        let start = self.selection();
        let command = if begin && !start.empty() && r.preset.day_cycle.is_none() {
            Some(serde_json::to_string(&crate::orders::Order::Legacy { start: Box::new(start) }).unwrap())
        } else {
            None
        };
        let cost: Vec<_> = r.legacy.tree.iter().zip(self.profile.tree).map(|(n, i)| n.cost.get(i as usize)).collect();
        let talents: Vec<_> = r.legacy.tree.iter().zip(self.profile.tree).map(|(n, i)| n.per * i as f32).collect();
        let t = &r.legacy.trials;
        let trial = self.selection.trial;
        let effects: Vec<_> =
            [t.dark.at, t.runners.at, t.elites.at, t.rush.at, t.king.at].into_iter().map(|at| trial >= at).collect();
        let bonus = json!({"hp":t.hp*trial as f32,"shards":t.shards*f64::from(trial),"rules":effects});
        json!({"profile":self.profile,"choice":self.selection,"result":self.reward,"command":command,
"cost":cost,"talents":talents,"bonus":bonus})
    }
    pub fn interact(
        &mut self,
        content: Option<&Catalog>,
        core: Option<&Session>,
        live: Option<&Stream>,
        text: &str,
    ) -> String {
        let Some(content) = content else { return json!({"error":"尚未载入规则"}).to_string() };
        let r = &content.rules;
        let Ok(req) = serde_json::from_str::<Request>(text) else {
            return json!({"error":"传承操作无效"}).to_string();
        };
        let begin = matches!(req, Request::Begin);
        let need = matches!(req, Request::Collect | Request::Settle | Request::Store { .. });
        let offline;
        let ledger = if !need {
            None
        } else if let Some(s) = live {
            s.frame.ledger.as_deref()
        } else {
            offline = core.filter(|s| s.game.lab.is_none()).and_then(|s| Ledger::read(&s.game.s, r));
            offline.as_ref()
        };
        match self.transact(r, req, ledger) {
            Ok(()) => self.panel(r, begin).to_string(),
            Err(error) => json!({"error":error}).to_string(),
        }
    }
}

#[cfg(test)]
mod tests;
