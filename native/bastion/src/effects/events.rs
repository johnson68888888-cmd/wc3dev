//! Convert ordered battle events to short-lived effects and sounds.
use super::*;
impl Stage {
    pub(super) fn process(&mut self, r: &Rules, lens: &Lens, msg: Message) {
        use Event::*;
        use Sample::*;
        self.received += 1;
        #[cfg(test)]
        self.audit.push(msg);
        match msg.event {
            Hit { target, amount, body } => self.hit_event(lens, target, amount, body),
            Evaded(p) => self.evaded(lens, p),
            Death(_) => self.play(Splat),
            Entered(_) => {}
            // The visible site supplies the material for both construction sounds.
            Built(id) => debug_assert_ne!(id, 0),
            Placed => {}
            Removed(_) | LordDown => self.play(Crash),
            Trained | Commerce | Research | Garrison => self.play(Coin),
            Reinforced => self.play(Build),
            Advancement | Warning => self.play(Bell),
            Dispatch(row) if row.visible(lens.seat) => self.news.push(row),
            Dispatch(_) => {}
            Wave(n) => self.wave_start(n),
            Melee => self.play(Slash),
            Shot(kind) => self.firing_sound(kind),
            Ray(p, q) => self.ray_event(r, lens, p, q),
            Mended(p) => self.mended(lens, p),
            WeaponContact(p, k) => self.contact(format!("impact:{}", k.index()), p, lens),
            SunArrow { p, landed } => self.contact(if landed { "edge-sun" } else { "wave-sun" }.into(), p, lens),
            Explosion(p, kind) => self.explosion(lens, p, kind, msg.step),
            Cast(c) => self.show_cast(msg.step, c, lens),
            Resumed(c) => self.resumed(msg.step, c),
            Interrupted { actor, start } => self.interrupted(actor, start),
            Extended { seat, extra } => self.extend_storm(seat, extra),
            Rite { actor, form, clip } => {
                debug_assert!(actor > 0 && clip < r.war.forms[form].clips.len())
            }
            Beat { p, form, clip, index } => {
                let clip = &r.war.forms[form].clips[clip].sounds[index].1;
                self.contact(format!("calamity:{clip}"), p, lens)
            }
            Forge { p, index } => self.contact(r.sky.sounds[index].clone(), p, lens),
            Arcane { p, index } => self.contact(r.arcane.sounds[index].clone(), p, lens),
            Doom { p, index } => self.contact(r.doom.sounds[index].clone(), p, lens),
            Horde { p, index } => self.contact(r.legion.sounds[index].clone(), p, lens),
            Water { p, index } => self.contact(r.tide.sounds[index].clone(), p, lens),
            Contact { p, aspect, slot, index } => {
                self.contact(r.wild.spell(aspect, slot).sound[index].1.clone(), p, lens)
            }
        }
    }
    fn evaded(&mut self, lens: &Lens, p: P) {
        if lens.lit(p) {
            self.contact("atk-evade".into(), p, lens);
            self.wounds.push(Wound(0, p.0, p.1, 0., 0., false, -1))
        }
    }
    fn wave_start(&mut self, n: u32) {
        if n != 0 {
            self.wave = Some(n)
        }
        self.play(Sample::Horn)
    }
    fn mended(&mut self, lens: &Lens, p: P) {
        self.contact("cast-blessing".into(), p, lens);
        self.strike(lens, Strike(2, p.0, p.1, 0., 0., 0.))
    }
    fn hit_event(&mut self, lens: &Lens, target: u32, amount: f32, body: Option<crate::events::Struck>) {
        debug_assert!(target > 0 && amount > 0.);
        self.hits += 1;
        if let Some(b) = body {
            self.wounded(target, amount, b, lens);
            self.bleed(amount, b, lens)
        }
    }
    fn firing_sound(&mut self, kind: Projectile) {
        use Sample::*;
        match kind {
            Projectile::Snipe => {
                self.gun = UnitKind::SNIPER;
                self.play(Crack)
            }
            Projectile::Unit(k) if k == UnitKind::GUNNER => {
                self.gun = k;
                self.play(Crack)
            }
            _ => self.play(Twang),
        }
    }
    fn ray_event(&mut self, r: &Rules, lens: &Lens, p: P, q: P) {
        self.contact(if self.gun == UnitKind::SNIPER { "atk-penetrate" } else { "atk-arrow" }.into(), q, lens);
        // The guns of the wall stand higher; their smoke is told from the ground they stand on.
        let (p, high) = crate::view::release::muzzle(r, self.gun, p, q, 0.).unwrap_or((p, 1.35));
        self.strike(lens, Strike(1, p.0, p.1, q.0, q.1, high))
    }
    fn explosion(&mut self, lens: &Lens, p: P, kind: Projectile, step: u32) {
        self.blasts.push((p, step + 8, self.received));
        self.strike(lens, Strike(3, p.0, p.1, 0., 0., 0.));
        let clip = match kind {
            Projectile::Frost | Projectile::DeepFrost => "atk-freeze",
            Projectile::Flame | Projectile::Unit(UnitKind::FIREBEARER) => "atk-oilhit",
            _ => "atk-blast",
        };
        self.contact(clip.into(), p, lens)
    }
    fn resumed(&mut self, step: u32, c: Cast) {
        self.serial += 1;
        self.active.push(Mark::new(self.serial, step, c))
    }
    fn interrupted(&mut self, actor: u32, start: u32) {
        self.active.retain(|m| !(start == m.start && matches!(m.skill,Act::Wild{actor:id,..} if id==actor)))
    }
    fn extend_storm(&mut self, seat: SeatId, extra: u32) {
        if let Some(m) =
            self.active.iter_mut().rev().find(|m| m.seat == seat && m.skill == Act::Hero(crate::hero::STORM))
        {
            m.life += extra
        }
    }
}
