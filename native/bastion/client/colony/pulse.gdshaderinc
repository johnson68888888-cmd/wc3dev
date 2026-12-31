// The heart of the calamities' spire: a strong beat and a weaker one behind it. home/halls.rs keeps the same time.
const float BEAT = 1.9;
float heart(float t) {
 float u = fract(t / BEAT) * BEAT;
 return exp(-pow((u - .16) / .11, 2.)) + .55 * exp(-pow((u - .5) / .14, 2.));
}
