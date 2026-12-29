// Show the bright cut and the hollow interior while construction advances.
 float edge = cut - spot.y + .035 * sin(spot.x * 17. + TIME * 3.) * sin(spot.z * 19. - TIME * 2.3);
 if (edge < 0.) discard;
 EMISSION += SEAM * (exp(-edge * 30.) * 1.3 + exp(-edge * 6.) * .1);
 if (!FRONT_FACING) {
  ALBEDO = vec3(.01, .05, .02);
  EMISSION = SEAM * (.05 + .3 * exp(-edge * 7.));
 }
