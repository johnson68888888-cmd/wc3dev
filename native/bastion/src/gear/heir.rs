//! Carry a copy. Scale each affix against its original roll so nightly rounding cannot compound.
use super::*;
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Origin {
    pub level: u8,
    pub values: Vec<f32>,
}
impl Gear {
    pub(crate) fn vault_copy(&self, r: &Rules) -> Option<Self> {
        if self.art.is_some() {
            return None;
        }
        let mut copy = self.clone();
        if copy.heir.as_ref().is_none_or(|h| h.level < copy.lv) {
            copy.heir = Some(Origin { level: copy.lv, values: copy.aff.iter().map(|a| a.v).collect() });
        }
        if copy.lv > r.legacy.vault_lv {
            copy.relevel(&r.stores, r.legacy.vault_lv)
        }
        Some(copy)
    }
    pub(crate) fn valid_heir(&self, r: &Rules) -> bool {
        self.art.is_none()
            && self.heir.is_some()
            && self.lv <= r.legacy.vault_lv
            && self.valid(&r.stores, r.legacy.trials.lv_cap)
    }
    fn relevel(&mut self, d: &Stores, lv: u8) {
        let h = self.heir.as_ref().unwrap();
        let factor = |n: u8| d.roll.lv_base + d.roll.lv_step * n as f64;
        let ratio = factor(lv) / factor(h.level);
        for (i, a) in self.aff.iter_mut().enumerate() {
            let v = h.values.get(i).copied().unwrap_or(a.v);
            let step = d.affixes[a.k].step;
            // A roll is an integer count of table steps. Recover it before the half-step tie, not after.
            let value = f64::from(v);
            let quantized = crate::math::double::round(value / step) * step;
            let original = if (value - quantized).abs() <= value * f64::from(f32::EPSILON) { quantized } else { value };
            a.v = (crate::math::double::round(original * ratio / step).max(1.) * step) as f32;
        }
        self.lv = lv;
    }
}
impl Kit {
    pub(crate) fn grow_heirs(&mut self, r: &Rules) -> bool {
        let mut changed = false;
        for g in self.slots.iter_mut().flatten() {
            if g.heir.as_ref().is_some_and(|h| g.lv < h.level) {
                g.relevel(&r.stores, g.lv + 1);
                changed = true
            }
        }
        if changed {
            self.touch()
        }
        changed
    }
}
