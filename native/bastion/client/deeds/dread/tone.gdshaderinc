// What each lord is made of. The numbers are those of src/deeds/show/dread.rs:
// 0 ember, 1 soul, 2 blood, 3 plague, 4 grief, 5 maw, 6 grave, 7 night, 8 corona, 9 rose,
// 10 vein, 11 broken machine, 12 amber.
const vec3 LOW[13]={vec3(.2,.025,.003),vec3(.05,.012,.14),vec3(.05,.001,.003),vec3(.04,.05,.004),vec3(.09,.002,.006),
 vec3(.17,.012,.002),vec3(.003,.045,.026),vec3(.022,.01,.07),vec3(.2,.03,.004),vec3(.07,.001,.005),vec3(.035,.0005,
 .0015),vec3(.12,.02,.02),vec3(.03,.009,.0006)};
const vec3 MID[13]={vec3(1.15,.24,.013),vec3(.42,.13,1.15),vec3(.42,.008,.016),vec3(.26,.34,.02),vec3(.75,.03,.03),
 vec3(1.1,.1,.01),vec3(.04,.62,.33),vec3(.24,.11,.85),vec3(1.2,.3,.025),vec3(.6,.012,.03),vec3(.34,.004,.008),
 vec3(1.05,.2,.05),vec3(.42,.14,.008)};
const vec3 HOT[13]={vec3(2.3,1.05,.22),vec3(1.5,.85,2.3),vec3(1.5,.16,.13),vec3(.9,1.1,.16),vec3(2.1,1.25,.42),
 vec3(2.3,.68,.1),vec3(.8,2.,1.15),vec3(1.05,.85,2.2),vec3(2.4,1.35,.38),vec3(1.7,.25,.28),vec3(2.,.2,.16),
 vec3(.75,1.25,2.3),vec3(2.1,1.35,.35)};
// The ground: 0 seams that run with light, 1 breath creeping over it, 2 something wet, 3 black glass.
const float SOIL[13]={0.,1.,2.,2.,1.,0.,0.,3.,0.,2.,2.,0.,2.};
