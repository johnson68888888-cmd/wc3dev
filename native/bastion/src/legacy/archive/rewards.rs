//! Settle a match and store one of its rewards in the vault.
use super::*;
impl Archive {
    pub(super) fn settle(&mut self, r: &Rules, ledger: Option<&Ledger>) -> Answer {
        let p = &mut self.profile;
        let d = &r.legacy;
        if self.reward.is_some() {
            return Ok(());
        }
        let Some(seen) = ledger else { return Ok(()) };
        let Some(row) = &seen.finished else { return Ok(()) };
        p.collect(r, seen);
        p.shards += row.shards;
        p.ach.extend(row.milestones.iter().cloned());
        let unlocked = if row.eligible && row.trial == p.trial && p.trial < d.trials.max {
            p.trial += 1;
            Some(p.trial)
        } else {
            None
        };
        let eligible = row.vault.iter().enumerate().filter_map(|(i, g)| g.as_ref().map(|_| i)).collect();
        self.reward = Some(Reward {
            shards: row.shards,
            unlocked,
            eligible,
            stored: None,
            nights: row.nights,
            kills: row.kills,
            boss: row.boss,
            win: row.win,
            trial: row.trial,
            delegated: row.delegated,
        });
        Ok(())
    }
    pub(super) fn store_reward(
        &mut self,
        r: &Rules,
        ledger: Option<&Ledger>,
        slot: usize,
        replace: Option<usize>,
    ) -> Answer {
        let p = &mut self.profile;
        let choice = &mut self.selection;
        let d = &r.legacy;
        let reward = self.reward.as_mut().ok_or("对局结束后才能存入")?;
        if reward.stored.is_some() {
            return Err("每局只能存入一件");
        }
        let current = ledger.and_then(|v| v.finished.as_ref()).ok_or("请在结算界面存入")?;
        let g = current.vault.get(slot).and_then(Option::as_ref).ok_or("只能存入普通装备，神器无法传承")?;
        let i = if let Some(i) = replace {
            *p.vault.get_mut(i).ok_or("请选择要替换的传家宝")? = g.clone();
            if choice.carry == Some(i) {
                choice.carry = None
            }
            i
        } else {
            if p.vault.len() >= d.vault_slots {
                return Err("传承仓库已满，请先选择要替换的传家宝");
            }
            p.vault.push(g.clone());
            p.vault.len() - 1
        };
        reward.stored = Some(i);
        Ok(())
    }
}
