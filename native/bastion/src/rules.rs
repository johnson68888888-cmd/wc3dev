//! Validated native balance rows. Per-scenario overrides belong with the row they modify.
use crate::kinds::Table;
use crate::kinds::{ArmorKind, Building, DamageKind, Keys, UnitKind};
use serde::Deserialize;
use std::sync::Arc;
#[derive(Deserialize, Default, Debug)]
#[serde(default)]
pub struct Spec {
    pub simultaneous: Option<Box<Spec>>,
    pub skill: Skill,
    #[serde(rename = "scalesWithWaves")]
    pub scales_with_waves: bool,
    pub veteran: bool,
    pub wild: crate::wild::Aspect,
    pub contract: bool,
    /// Swings with a windup, so it steps in to the torso of a wide target (space/reach.rs).
    #[serde(skip)]
    pub trim: bool,
    pub unique: bool,
    pub melee: bool,
    pub origin: String,
    pub copy: Option<String>,
    pub role: String,
    pub cap: usize,
    pub yaw: f32,
    pub spoils: usize,
    pub saw: (f32, usize, f32, i32),
    pub garrison: usize,
    pub perches: Vec<crate::research::defs::Perch>,
    #[serde(rename = "perchScale")]
    pub perch_scale: f32,
    pub multi: usize,
    pub noise: f32,
    pub taunt: f32,
    pub sight: f32,
    pub light: bool,
    pub depth: i32,
    pub flammable: f32,
    pub regen: f32,
    pub mana: f32,
    #[serde(rename = "manaRegen")]
    pub mana_regen: f32,
    pub hp: f32,
    pub armor: f32,
    pub shield: ArmorKind,
    pub damage: f32,
    pub attack: DamageKind,
    pub rate: f32,
    pub range: f32,
    pub splash: f32,
    pub gold: i32,
    pub wood: i32,
    pub seconds: f32,
    pub pop: i32,
    pub needs: Vec<Building>,
    pub width: i32,
    pub height: f32,
    pub zone: f32,
    pub income: [i32; 2],
    pub min: f32,
    pub train: Vec<UnitKind>,
    pub speed: f32,
    pub body: f32,
    pub bdmg: f32,
    pub crit: f32,
    pub mul: f32,
    pub evade: f32,
    pub scale: [f32; 2],
    pub shot: f32,
    pub factor: f32,
    pub stride: f32,
    pub arc: f32,
    pub high: f32,
}
pub use crate::kinds::Skill;
#[derive(Deserialize)]
pub struct WavePlan {
    pub number: u32,
    pub count: u32,
    pub unit: UnitKind,
    pub spread: f32,
}
#[derive(Deserialize)]
pub struct Cost {
    pub gold: i32,
    pub wood: i32,
}
#[derive(Deserialize)]
pub struct Store {
    pub gold: [i32; 2],
    pub wood: [i32; 2],
    pub barter: Barter,
}
/// `rate` of one good buys one of the other, a lot of `lot` of the store at a time.
#[derive(Deserialize)]
pub struct Barter {
    pub rate: i32,
    pub lot: f32,
}
#[derive(Deserialize)]
pub struct Soft {
    pub at: f32,
    pub rate: f32,
}
#[derive(Deserialize)]
pub struct Mix {
    pub from: u32,
    pub base: f32,
    #[serde(rename = "perWave")]
    pub per_wave: f32,
}
#[derive(Deserialize)]
pub struct Scale {
    pub base: f32,
    #[serde(rename = "perWave")]
    pub per_wave: f32,
    #[serde(rename = "final")]
    pub last: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stage {
    pub min: u16,
    pub max: u16,
    pub min_dist: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Waves {
    pub cooperation: [f32; crate::seats::COMMANDERS],
    pub twin: [crate::seats::Course; 2],
    pub stage: Stage,
    pub size: Scale,
    pub spread: Scale,
    pub runners: Mix,
    pub fats: Mix,
    pub two_sides_from: u32,
    pub warn_before: u32,
    pub boss_delay: u32,
    pub hp_per_wave: f32,
    pub dmg_per_wave: f32,
    pub night_hp_per_wave: f32,
    pub night_dmg_per_wave: f32,
    pub hell_hp_per_wave: f32,
    pub hell_dmg_per_wave: f32,
    pub armor_per_wave: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Build {
    pub ignite: f32,
    pub heat_rate: f32,
    pub ignite_heat: f32,
    pub cool: f32,
    pub burn_dps: f32,
    pub site_hp: f32,
    pub manor_zombies: usize,
    pub queue: usize,
    pub refund: f32,
    pub cancel_refund: f32,
    pub wall_run: usize,
    pub repair_cost: f32,
    pub repair_min: f32,
    pub repair_min_t: f32,
    pub repair_hit_speed: f32,
    pub repair_hit_t: f32,
    pub house_zombies: usize,
    pub door_out: f32,
    pub rally_ahead: f32,
    pub rally_spread: f32,
    pub zombie_clear: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Horde {
    pub stragglers: usize,
    pub sol_range: f32,
    pub noise_r: f32,
    pub reach_soldier: f32,
    pub reach_building: f32,
    pub wake_soldier: f32,
    pub wake_flow: f32,
    pub corpse_t: f32,
    pub hit_at: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Heal {
    pub think_ticks: u32,
    pub amount: f32,
    pub radius: f32,
    pub interval: f32,
    pub hero_factor: f32,
}
#[derive(Deserialize)]
pub struct Burn {
    pub dps: f32,
    pub dur: f32,
    pub tick: f32,
    pub attack: DamageKind,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Flight {
    pub hit_y: f32,
    pub arc_per_m: f32,
    pub arc_max: f32,
}
/// Share of full health regained each second within `r` metres of shelter while no foe stands inside `calm`.
#[derive(Deserialize)]
pub struct Rest {
    pub r: f32,
    pub calm: f32,
    pub share: f32,
    pub core: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Soldier {
    pub rest: Rest,
    pub formation: f32,
    pub arrive: f32,
    pub post_tol: f32,
    pub stuck_frac: f32,
    pub queue_cap: usize,
    pub chase: Chase,
    pub melee_acquire: f32,
    pub stuck_t: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Chase {
    pub direct: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Sleep {
    pub near: f32,
    pub edge: f32,
    pub groups: u32,
    pub cap: usize,
    pub tries: u32,
    pub spacing: f32,
    pub size: SleepSize,
    pub radius: f32,
    pub fat_from: f32,
    pub fat_chance: f32,
    pub runner_chance: f32,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SleepSize {
    pub base: f32,
    pub rand: f32,
    pub per_metre: f32,
}
#[derive(Deserialize)]
pub struct Rules {
    pub siege: crate::seats::Siege,
    pub deputy: crate::seats::deputy::Policy,
    pub dispatch: crate::dispatch::Settings,
    pub legacy: crate::legacy::Ruleset,
    pub levels: [crate::waves::colony::Level; 5],
    pub colony: crate::waves::colony::Industry,
    pub mode: crate::seats::Mode,
    #[serde(skip)]
    pub keys: Arc<Keys>,
    /// The widest body of all units.
    #[serde(skip)]
    pub widest: f32,
    pub wild: crate::wild::defs::Wilderness,
    pub tide: crate::deeds::Tide,
    pub sky: crate::deeds::sky::Forge,
    pub arcane: crate::deeds::arcane::Court,
    pub doom: crate::deeds::doom::Book,
    pub legion: crate::deeds::horde::Legion,
    pub maps: Vec<crate::world::defs::Entry>,
    pub frontier: crate::frontier::defs::Frontier,
    #[serde(rename = "climateMap")]
    pub region: crate::world::defs::Clime,
    pub stores: crate::gear::defs::Stores,
    pub war: crate::war::defs::Council,
    pub unsealed: crate::unsealed::defs::Chapter,
    pub climate: crate::climate::defs::Climate,
    pub studies: crate::research::defs::Academies,
    pub designs: Table<Building, Vec<Spec>>,
    pub champion: crate::hero::defs::HeroRules,
    pub sleep: Sleep,
    pub soldier: Soldier,
    pub burn: Burn,
    pub flight: Flight,
    pub buildings: Table<Building, Spec>,
    pub units: Table<UnitKind, Spec>,
    pub matrix: Vec<Vec<f32>>,
    pub armor_k: f32,
    pub soft: Soft,
    pub preset: crate::Preset,
    pub distance: f32,
    pub income: u32,
    pub first: u32,
    pub gap: u32,
    pub waves: u32,
    pub wave: Waves,
    pub plans: std::collections::BTreeMap<u32, WavePlan>,
    pub build: Build,
    pub zombie: Horde,
    pub storage: Store,
    pub ministry: Heal,
}
impl Rules {
    pub fn verify(&self) -> Result<(), &'static str> {
        if !self.siege.defenses.valid(self) {
            return Err("机械和法塔建造计划有误");
        }
        if self.stores.slots != [6, 6, 3]
            || !self.stores.verify()
            || !self.stores.items.iter().all(|d| d.stack > 0 && d.group < 3)
        {
            return Err("装备或物品引用无效");
        }
        if self.units.len() < UnitKind::BASE.len()
            || self.buildings.len() != self.designs.len()
            || self.studies.subjects.len() != 19
        {
            return Err("缺少单位、建筑或科技行");
        }
        Ok(())
    }
    pub fn damage(
        &self,
        power: f32,
        attack: DamageKind,
        victim: &Spec,
        extra: f32,
    ) -> crate::waves::colony::mutations::Hit {
        let a = victim.armor + extra;
        let effective = a.min(self.soft.at) + (a - self.soft.at).max(0.) * self.soft.rate;
        let power = power * self.matrix[attack.index()][victim.shield.index()] / (1. + effective * self.armor_k);
        crate::waves::colony::mutations::Hit::new(power, attack)
    }
}
