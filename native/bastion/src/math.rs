//! Simulation math. The pinned pure-Rust implementations have CPU-specific dispatch disabled.
//! Keep scalar operations in the same order and do not enable fused/fast math in the build.
pub use libm::{
    asinf as asin, atan2f as atan2, ceilf as ceil, cosf as cos, expf as exp, floorf as floor, powf, roundf as round,
    sincosf as sin_cos, sinf as sin, tanf as tan,
};
/// Double precision for land generation and quantized rewards.
pub mod double {
    pub use libm::{ceil, cos, floor, pow, round, sin, sqrt};
    pub fn square(x: f64) -> f64 {
        x * x
    }
    pub fn fract(x: f64) -> f64 {
        x - libm::trunc(x)
    }
}
/// The processor's own root. IEEE 754 fixes every bit of it, unlike the functions above.
#[inline]
pub fn sqrt(x: f32) -> f32 {
    x.sqrt()
}
/// `libm::hypotf` with that root. Lengths too long or too short for a square take the original way.
#[inline]
pub fn hypot(x: f32, y: f32) -> f32 {
    let (long, short) = if x.abs() < y.abs() { (y.abs(), x.abs()) } else { (x.abs(), y.abs()) };
    if !(1e-15..1e15).contains(&short) || long >= 1e15 || long > short * 1e6 {
        return libm::hypotf(x, y);
    }
    sqrt((long as f64 * long as f64 + short as f64 * short as f64) as f32)
}
#[inline]
pub fn sign(x: f32) -> f32 {
    if x.is_nan() { x } else { libm::copysignf(1., x) }
}
#[inline]
pub fn square(x: f32) -> f32 {
    x * x
}
#[inline]
pub fn fract(x: f32) -> f32 {
    x - libm::truncf(x)
}
#[inline]
pub fn radians(a: f32) -> f32 {
    a * (std::f32::consts::PI / 180.)
}
pub fn rem_euclid(x: f32, d: f32) -> f32 {
    let r = libm::fmodf(x, d);
    if r < 0. { r + d.abs() } else { r }
}
pub fn powi(mut base: f32, exp: i32) -> f32 {
    let mut n = exp.unsigned_abs();
    let mut power = 1.;
    while n != 0 {
        if n & 1 != 0 {
            power *= base
        }
        base *= base;
        n >>= 1;
    }
    if exp < 0 { 1. / power } else { power }
}
#[test]
fn exact_edges_and_rounding() {
    assert_eq!(sqrt(2.).to_bits(), 0x3fb5_04f3);
    assert_eq!(atan2(1., 1.).to_bits(), 0x3f49_0fdb);
    assert_eq!(hypot(3., 4.), 5.);
    assert_eq!(sin_cos(0.), (0., 1.));
    assert_eq!(powf(4., 0.5), 2.);
    assert_eq!(powi(0.5, 3), 0.125);
    assert_eq!(rem_euclid(-3.5, 2.), 0.5);
    assert_eq!((sign(-0.), sign(0.)), (-1., 1.));
    assert_eq!(fract(-1.75), -0.75);
    assert_eq!((round(-1.5), round(2.5)), (-2., 3.));
    assert_eq!((floor(-1.1), ceil(-1.1)), (-2., -1.))
}
#[test]
fn the_processors_root_equals_the_portable_one() {
    for bits in (0..=u32::MAX).step_by(4093) {
        let x = f32::from_bits(bits);
        let (own, soft) = (sqrt(x), libm::sqrtf(x));
        assert!(own.to_bits() == soft.to_bits() || own.is_nan() && soft.is_nan(), "{x}");
    }
}
#[test]
fn lengths_equal_the_portable_ones() {
    let mut dice = 1u32;
    let mut any = || {
        dice = dice.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        dice ^ dice >> 15
    };
    for i in 0..2_000_000 {
        let (a, b) = (any(), any());
        // Half of them as long as the ways of a match, half anything at all.
        let part = |n: u32| if i % 2 == 0 { (n as i32) as f32 * 1e-7 } else { f32::from_bits(n) };
        let (x, y) = (part(a), part(b));
        let (own, soft) = (hypot(x, y), libm::hypotf(x, y));
        assert!(own.to_bits() == soft.to_bits() || own.is_nan() && soft.is_nan(), "{x} {y}");
    }
}
