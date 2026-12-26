// The first three bodies. Flesh, articulated bone and ringing obsidian must be distinct at combat scale.
import type { Layers } from './cast-material.ts';

export const CALAMITY_LAYERS: Layers = {
  'calamity:snarl': [
    ['beast', 0.9, 1.35],
    ['hiss', 0.6, 1.41],
    ['muck', 0.38, 0],
  ],
  'calamity:chomp': ['bite', ['skull', 0.91, 0.72], ['muck', 0.55, 1.03, 0.016], ['bone', 0.44, 1.34, 0.087]],
  'calamity:coil': [
    ['swell', 0.83, 0],
    ['claws', 0.39, 0.9],
    ['belly', 0.51, 1.2],
  ],
  'calamity:lash': [
    ['whip', 0.87, 0.6],
    ['windclose', 0.87, 0.76],
    ['palm', 0.8, 0.79, 0.014],
    ['gravel', 0.44, 0.86, 0.13],
  ],
  'calamity:retch': [
    ['rasp', 0.91, 0.78],
    ['belly', 0.84, 1.53],
    ['wet', 0.56, 0],
  ],
  'calamity:gush': [
    ['muck', 0.7, 1.35],
    ['acid', 0.82, 1.54],
    ['hiss', 0.41, 1.48],
  ],
  'calamity:splash': [
    ['wet', 0.92, 0.95],
    ['sizzle', 0.68, 1.11],
    ['bubbles', 0.44, 1.41],
  ],
  'calamity:draught': [
    ['suction', 0.63, 0.52],
    ['belly', 0.75, 0],
    ['hiss', 0.65, 0.83],
    ['wet', 0.55, 0],
  ],
  'calamity:sink': [
    ['gravel', 0.71, 1.7],
    ['root', 0.48, 1.75],
    ['rock', 0.61, 0],
  ],
  'calamity:plunge': [
    ['palm', 0.83, 0.68],
    ['stonebed', 0.86, 0.92],
    ['muck', 0.52, 1.02],
    ['rock', 0.57, 1.47],
  ],
  'calamity:ridge': [
    ['crust', 0.81, 1.19],
    ['grit', 0.63, 1.06, 0.14],
    ['gravel', 0.69, 0],
  ],
  'calamity:breach': ['tree', ['palm', 0.86, 0.63], ['beast2', 0.65, 0.78], ['dirt', 0.58, 0.78, 0.3]],
  'calamity:fall': [
    ['stonebed', 0.95, 0.73],
    ['crust', 0.58, 0.9],
    ['swell', 0.49, 0.73, 0.05],
  ],
  'calamity:rear': [
    ['beast', 0.76, 0.71],
    ['shell', 0.73, 0],
    ['suction', 0.7, 0.95],
  ],
  'calamity:sunder': [
    ['crust', 1, 0.87],
    ['bone', 0.61, 1.23],
    ['root', 0.68, 0],
    ['rasp', 0.46, 0.92, 0.19],
  ],
  'calamity:maw': [
    ['skull', 0.92, 0.57],
    ['punch', 0.69, 0.54],
    ['tree', 0.73, 0.94],
    ['muck', 0.58, 0.56, 0.065],
    ['beast', 0.67, 0.7, 0.15],
  ],
  'calamity:gnash': [
    ['bite', 0.92, 1.17],
    ['pulse', 0.64, 1.83],
    ['shell', 0.65, 1.33],
  ],
  'calamity:gulp': [
    ['belly', 1, 1.37],
    ['deep', 0.6, 1.57],
    ['wet', 0.41, 1.69],
  ],
  'calamity:howl': [
    ['beast2', 0.89, 0.79],
    ['rasp', 0.63, 0.75, 0.025],
    ['drake', 0.54, 1.14],
  ],
  'calamity:heave': [
    ['swell', 0.69, 1.11],
    ['shell', 0.66, 1.33],
    ['grit', 0.43, 0.86],
  ],
  'calamity:raise': [
    ['bone', 0.6, 1.29],
    ['links', 0.69, 1.33],
    ['windturn', 0.56, 0],
  ],
  'calamity:rap': [
    ['skull', 1, 1.19],
    ['stamp', 0.7, 1.11],
    ['clack', 0.52, 0.81, 0.03],
  ],
  'calamity:toll': [
    ['chime', 0.72, 1.25],
    ['bone', 0.81, 0.88],
    ['platehit', 0.51, 1.21],
  ],
  'calamity:reach': [
    ['links', 0.81, 1.33],
    ['bone', 0.49, 1.05],
    ['gale', 0.78, 0],
  ],
  'calamity:scrape': [
    ['stonebed', 0.86, 0.91],
    ['claws2', 0.82, 0.62],
    ['gravel', 0.62, 0.89, 0.087],
  ],
  'calamity:sprout': [
    ['tree', 0.57, 1.23],
    ['bone', 0.96, 1.61],
    ['grit', 0.56, 0],
  ],
  'calamity:clutch': [
    ['skull', 0.89, 0.78],
    ['lockhit', 0.82, 0.72],
    ['bone', 0.65, 1.19],
  ],
  'calamity:inhale': [
    ['chime', 0.51, 0],
    ['void', 0.67, 0],
    ['links', 0.45, 1.19],
  ],
  'calamity:knell': [
    ['chime', 0.89, 0.56],
    ['platehit', 0.91, 0.77],
    ['skull', 0.71, 0.67],
    ['crust', 0.62, 1.21, 0.046],
  ],
  'calamity:delve': [
    ['bone', 0.64, 1.21],
    ['grit', 0.79, 0],
    ['stamp', 0.58, 0.71],
  ],
  'calamity:wrench': [
    ['root', 0.78, 1.04],
    ['crust', 0.71, 0],
    ['keyring', 0.56, 0.82],
    ['gravel', 0.6, 0.96, 0.19],
  ],
  'calamity:uprooted': [
    ['tree', 0.97, 1.25],
    ['palm', 0.84, 0.79],
    ['bone', 0.7, 0.85, 0.08],
  ],
  'calamity:capsize': [
    ['crust', 1, 0.68],
    ['comet', 0.77, 1.35],
    ['chime', 0.39, 0.64, 0.04],
    ['bone', 0.66, 1.1, 0.084],
  ],
  'calamity:crumble': [
    ['rock', 0.93, 1.45],
    ['gravel', 0.77, 0.95, 0.08],
    ['dirt', 0.55, 0.96, 0.29],
  ],
  'calamity:portcullis': [
    ['lift', 0.71, 1.23],
    ['platehit', 0.89, 0.73],
    ['lockhit', 0.92, 0.65],
    ['rack', 0.65, 1.14, 0.13],
  ],
  'calamity:grasp': [
    ['snap', 0.79, 1.21],
    ['skull', 0.84, 0.84],
    ['punch', 0.62, 1.19],
  ],
  'calamity:palm': [
    ['palm', 0.9, 1.08],
    ['bone', 0.66, 1.4],
    ['grit', 0.48, 1.32],
  ],
  'calamity:whet': [
    ['sabre', 0.79, 0],
    ['crystal', 0.51, 1.34],
    ['webdraw', 0.59, 0],
  ],
  'calamity:slash': [
    ['slice3', 0.9, 0.87],
    ['bladeair', 0.74, 1.13],
    ['iceflake', 0.74, 0.96],
  ],
  'calamity:shiver': [
    ['crystal', 0.71, 1.17],
    ['iceflake', 0.82, 0.92],
    ['shatter', 0.47, 1.4, 0.058],
  ],
  'calamity:whisk': [
    ['whip', 0.91, 1.21],
    ['aircut', 0.68, 0.87],
    ['slice2', 0.7, 1.27],
  ],
  'calamity:furrow': [
    ['sabre', 0.86, 0.84],
    ['crust', 0.79, 1.36],
    ['shatter', 0.57, 1.42, 0.024],
  ],
  'calamity:shatter': [
    ['break', 0.99, 0.86],
    ['iceflake', 0.65, 0.73, 0.053],
    ['dirt', 0.44, 1.07, 0.27],
  ],
  'calamity:ruffle': [
    ['flap', 0.9, 1.08],
    ['flap2', 0.54, 1.21, 0.071],
    ['bladeair', 0.71, 0],
  ],
  'calamity:dart': [
    ['spear3', 0.81, 1.37],
    ['aircut', 0.83, 1.12],
    ['iceflake', 0.52, 1.43, 0.035],
  ],
  'calamity:recall': [
    ['suction', 0.84, 1.34],
    ['windturn', 0.67, 0],
    ['slice2', 0.57, 1.27, 0.085],
  ],
  'calamity:furl': [
    ['flap2', 0.85, 1.61],
    ['cloth', 0.58, 1.89],
    ['windclose', 0.74, 0],
  ],
  'calamity:vanish': [
    ['aircut', 0.82, 0.91],
    ['flap', 0.85, 0.73],
    ['void', 0.55, 1.44],
  ],
  'calamity:stoop': [
    ['windturn', 1, 0],
    ['flap2', 0.62, 1.92],
  ],
  'calamity:crash': [
    ['comet', 0.87, 1.26],
    ['break', 0.82, 0.9],
    ['sabre', 0.57, 0.71],
    ['palm', 0.71, 0.86],
  ],
  'calamity:intone': [
    ['crystal', 0.82, 0.72],
    ['star', 0.61, 1.23],
    ['seal', 0.74, 0],
  ],
  'calamity:rend': [
    ['slice2', 0.87, 0.68],
    ['break', 0.91, 0.87],
    ['aircut', 0.67, 0.82],
  ],
  'calamity:pry': [
    ['shatter', 0.71, 1.41],
    ['webdraw', 0.76, 0],
    ['bladeair', 0.84, 0],
  ],
  'calamity:firmament': [
    ['comet', 0.84, 1.02],
    ['break', 0.92, 0.71],
    ['collide', 0.69, 0.7],
    ['crystal', 0.57, 0.81, 0.14],
  ],
  'calamity:thorns': [
    ['shatter', 0.8, 0.94],
    ['tree', 0.68, 1.49],
    ['slice2', 0.56, 0.9],
  ],
  'calamity:gather': [
    ['seal', 0.86, 1.12],
    ['suction', 0.59, 0.83],
    ['crystal', 0.55, 0],
  ],
  'calamity:unveil': [
    ['star', 0.78, 0.98],
    ['collide', 0.91, 0.88],
    ['shatter', 0.58, 0.76, 0.058],
  ],
};
