//! Simulation math. The pinned pure-Rust implementations have CPU-specific dispatch disabled.
//! Keep scalar operations in the same order and do not enable fused/fast math in the build.
pub use libm::{
    asinf as asin, atan2f as atan2, ceilf as ceil, cosf as cos, expf as exp, floorf as floor, hypotf as hypot, powf,
    roundf as round, sincosf as sin_cos, sinf as sin, sqrtf as sqrt, tanf as tan,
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
