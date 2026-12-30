//! Small, seekable demonstration of orders. Its private targets never enter the campaign or a player's save.
use super::{Contact, Figure, Group, HZ, Impact, Kind, Order, Owner, P, RETIRE, Role};
use crate::math;
use serde::Serialize;
use std::f32::consts::FRAC_PI_2;

const LENGTH: u16 = 10 * HZ;
const POST: P = P(0.15, 0.);
const START: P = P(-4.91, 0.);

#[derive(Serialize)]
pub struct Frame {
    owner: P,
    members: Vec<Figure>,
    targets: [Contact; 3],
    impacts: Vec<Impact>,
}

#[derive(Serialize)]
pub struct Exercise {
    pub frames: Vec<Frame>,
    pub tuning: super::Profile,
    pub anchor: P,
    pub hz: u16,
    pub life: u16,
}

fn roster(kind: Kind) -> [Contact; 3] {
    let role = match kind {
        Kind::Swift => Role::Missile,
        Kind::Beacon | Kind::Ark => Role::Friend,
        _ => Role::Enemy,
    };
    std::array::from_fn(|i| {
        let (hp, max_hp) = match role {
            Role::Missile => (1, 1),
            Role::Friend => ([52, 23, 36][i], 100),
            Role::Enemy => ([81, 133, 111][i], 150),
        };
        Contact { id: i as u32 + 1, at: P([1.41, 4.61, 1.97][i], (i as f32 - 1.) * 2.927), role, hp, max_hp }
    })
}

fn move_host(kind: Kind, at: u16, targets: &mut [Contact; 3]) -> Owner {
    let t = f32::from(at) / f32::from(HZ);
    let drift = math::sin(0.792 * t);
    let place = START.offset(1.617 * drift, 2.1 * math::sin(t * 1.294));
    if kind == Kind::Swift {
        for (i, c) in targets.iter_mut().enumerate() {
            let offset = (at + 31 * i as u16) % 102;
            if offset == 0 {
                c.hp = 1;
            }
            let u = f32::from(offset) / 102.;
            c.at = P(7.41 - 12.93 * u, (i as f32 - 1.) * (3.03 - 2.1 * u));
        }
    }
    Owner { id: 9, at: place, yaw: FRAC_PI_2, max_hp: 210, power: 52, alive: true }
}

fn apply(group: &mut Group, c: &mut Contact, hit: &Impact) {
    if c.hp == 0 {
        return;
    }
    match hit.kind {
        Kind::Beacon => c.hp = (c.hp + hit.power).min(c.max_hp),
        Kind::Swift => c.hp = 0,
        Kind::Ark => {
            c.at = hit.destination;
            c.hp = c.max_hp;
        }
        kind => {
            c.hp = c.hp.saturating_sub(hit.power);
            if kind == Kind::Bastion {
                c.at = hit.destination;
            }
            if kind == Kind::Kitsune {
                c.at = c.at.along(c.at.aim(hit.destination), 0.791);
            }
            if c.hp == 0 {
                group.claim(usize::from(hit.slot));
            }
        }
    }
}

/// Mode 0 belongs to the cinematic. The other modes are driven by exactly the same controller as a future hero.
pub fn rehearse(kind: Kind, mode: u8, focus: u32) -> Option<Exercise> {
    let order = match mode {
        1 => Order::Follow,
        2 => Order::Guard(POST),
        3 if (1..=3).contains(&focus) => Order::Mark(focus),
        4 => Order::Auto,
        _ => return None,
    };
    let mut targets = roster(kind);
    let tuning = super::Profile { duration: LENGTH - RETIRE - 3, ..kind.profile() };
    let mut group = Group::summon(kind, move_host(kind, 0, &mut targets), tuning).ok()?;
    group.command(order);
    let mut frames = Vec::with_capacity(usize::from(LENGTH) + 1);
    for t in 0..=LENGTH {
        let owner = move_host(kind, t, &mut targets);
        let mut impacts = Vec::new();
        group.advance(owner, &targets, &mut impacts);
        for member in group.members() {
            if let Some(id) = member.passenger {
                targets[id as usize - 1].at = member.at;
            }
        }
        for hit in &impacts {
            apply(&mut group, &mut targets[hit.victim as usize - 1], hit);
        }
        frames.push(Frame { owner: owner.at, members: group.figures().collect(), targets, impacts });
    }
    Some(Exercise { frames, tuning, anchor: POST, hz: HZ, life: LENGTH / HZ })
}

#[cfg(test)]
mod tests {
    use super::super::Pose;
    use super::*;

    #[test]
    fn every_order_rehearses_the_real_controller() {
        for kind in Kind::ALL {
            for (mode, focus) in [(1, 1), (2, 1), (3, 1), (3, 2), (3, 3), (4, 1)] {
                let scene = rehearse(kind, mode, focus).unwrap();
                assert_eq!(scene.frames.len(), usize::from(LENGTH) + 1);
                let hits: Vec<_> = scene.frames.iter().flat_map(|f| &f.impacts).collect();
                assert_eq!(mode == 1, hits.is_empty(), "{kind:?} mode {mode} target {focus}");
                if mode == 3 {
                    assert!(hits.iter().all(|i| i.victim == focus));
                }
                let last = scene.frames.last().unwrap();
                assert!(last.members.iter().all(|m| m.show == 0. && m.health == 0));
                for frame in &scene.frames {
                    for m in &frame.members {
                        assert!(m.at.inside() && (0.0..=1.0).contains(&m.phase));
                    }
                    for hit in &frame.impacts {
                        assert!(hit.origin.inside() && hit.destination.inside());
                    }
                }
            }
        }
    }

    #[test]
    fn no_implicit_exercise_when_a_cinematic_is_selected() {
        for (mode, focus) in [(0, 1), (5, 1), (3, 0), (3, 4)] {
            assert!(rehearse(Kind::Ark, mode, focus).is_none());
        }
    }
    #[test]
    fn presentation_remains_bounded_through_reversals_and_recovery() {
        for kind in Kind::ALL {
            let scene = rehearse(kind, 4, 1).unwrap();
            let mut moved = false;
            for pair in scene.frames.windows(2) {
                for (old, new) in pair[0].members.iter().zip(&pair[1].members) {
                    // The seekable timeline holds the final invisible frame after Group.finished().
                    if old.show == 0. && new.show == 0. {
                        assert_eq!(old, new);
                        continue;
                    }
                    assert!((0.0..=1.).contains(&new.gait));
                    assert!((old.gait - new.gait).abs() <= 0.291);
                    assert!(new.turn.abs() <= 0.448);
                    assert!(new.bank.abs() <= 0.448);
                    assert!((new.bank - old.bank - (new.turn - old.bank) / 3.).abs() < 0.00001);
                    assert!((new.yaw - old.yaw - new.turn).abs() < 0.00002);
                    assert_eq!(new.travel, P(new.at.0 - old.at.0, new.at.1 - old.at.1));
                    if let Some(release) = new.release {
                        assert!(release.valid());
                        assert!(matches!(new.pose, Pose::Idle | Pose::Walk | Pose::Die));
                        assert_eq!(release.age, old.release.map_or(1, |r| r.age + 1));
                        if release.age == 1 {
                            assert_eq!(old.pose, Pose::Attack);
                            assert_eq!(old.phase, release.phase);
                        }
                    }
                    moved |= new.gait > 0.35;
                }
            }
            assert!(moved, "{kind:?}");
        }
    }
}
