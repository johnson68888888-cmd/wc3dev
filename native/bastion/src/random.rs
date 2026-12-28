//! Separate, saved xorshift32 streams. Domain tags and owner ids are stable across table reordering.
//! The low-level integer operations here are identical on 32- and 64-bit targets.
use crate::seats::SeatId;
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct Dice(u32);
impl Dice {
    fn new(seed: u32, domain: [u8; 4], owner: u32) -> Self {
        let mut x = seed ^ u32::from_le_bytes(domain) ^ owner.wrapping_mul(0x9e37_79b9);
        x = (x ^ (x >> 16)).wrapping_mul(0x7feb_352d);
        x = (x ^ (x >> 15)).wrapping_mul(0x846c_a68b);
        Self((x ^ (x >> 16)).max(1))
    }
    pub fn valid(self) -> bool {
        self.0 != 0
    }
    pub fn appearance(seed: u32, id: u32) -> Self {
        Self::new(seed, *b"look", id)
    }
    pub fn horde(seed: u32, id: SeatId) -> Self {
        Self::new(seed, *b"hive", id.0.into())
    }
    pub fn strategy(seed: u32, id: SeatId) -> Self {
        Self::new(seed, *b"plan", id.0.into())
    }
    // A failed rush prompts a different late plan. Each set of three commanders
    // gets distinct plans to avoid rebuilding identical armies indefinitely.
    pub fn siege(seed: u32, id: SeatId) -> usize {
        let index = id.index();
        let mut dice = Self::new(seed, *b"camp", (index / 3) as u32);
        let mut deck = [0, 1, 2];
        deck.swap(2, dice.index(3));
        deck.swap(1, dice.index(2));
        deck[index % 3]
    }
    pub fn loot(seed: u32, id: SeatId) -> Self {
        Self::new(seed, *b"loot", id.0.into())
    }
    pub fn workshop(seed: u32, id: SeatId) -> Self {
        Self::new(seed, *b"gear", id.0.into())
    }
    pub fn unit(&mut self) -> f32 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        (x >> 8) as f32 / 16777216.
    }
    pub fn index(&mut self, n: usize) -> usize {
        (self.unit() * n as f32) as usize
    }
    pub fn pick<T: Copy>(&mut self, v: &[T]) -> T {
        v[self.index(v.len())]
    }
}
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct Streams {
    pub spawn: Dice,
    pub combat: Dice,
    pub wild: Dice,
    pub map: Dice,
}
impl Streams {
    pub fn new(seed: u32) -> Self {
        Self {
            spawn: Dice::new(seed, *b"wave", 0),
            combat: Dice::new(seed, *b"duel", 0),
            wild: Dice::new(seed, *b"wild", 0),
            map: Dice::new(seed, *b"land", 0),
        }
    }
    pub fn valid(self) -> bool {
        [self.spawn, self.combat, self.wild, self.map].into_iter().all(Dice::valid)
    }
}
#[test]
fn each_domain_and_owner_can_advance_independently() {
    for seed in [0, 3, 2026, u32::MAX] {
        let streams = Streams::new(seed);
        assert!(streams.valid());
        let draws = [
            streams.spawn,
            streams.combat,
            streams.wild,
            streams.map,
            Dice::loot(seed, SeatId(0)),
            Dice::workshop(seed, SeatId(0)),
            Dice::loot(seed, SeatId(1)),
            Dice::workshop(seed, SeatId(1)),
            Dice::appearance(seed, 42),
        ];
        for (i, d) in draws.iter().enumerate() {
            assert!(!draws[..i].contains(d));
            let mut noisy = draws;
            for _ in 0..1000 {
                assert!((0.0..1.).contains(&noisy[i].unit()));
            }
            for (j, mut expected) in draws.into_iter().enumerate() {
                assert_eq!(noisy[j].unit().to_bits() == expected.unit().to_bits(), i != j);
            }
        }
    }
}
#[test]
fn zero_stream_is_invalid_and_resume_continues_each_sequence() {
    let (r, mut g) = crate::tests::setup();
    for _ in 0..1000 {
        g.s.streams.wild.unit();
        g.s.seats[g.s.acting].kit.workshop.unit();
    }
    let a = g.save();
    let next = g.s.streams.wild.unit();
    let loot = g.s.seats[g.s.acting].kit.loot.unit();
    let forge = g.s.seats[g.s.acting].kit.workshop.unit();
    assert!(g.restore(&r, &a));
    assert_eq!(next, g.s.streams.wild.unit());
    assert_eq!(loot, g.s.seats[g.s.acting].kit.loot.unit());
    assert_eq!(forge, g.s.seats[g.s.acting].kit.workshop.unit());
    g.s.streams.combat = Dice::default();
    let bad = g.save();
    assert!(!g.restore(&r, &bad));
}
