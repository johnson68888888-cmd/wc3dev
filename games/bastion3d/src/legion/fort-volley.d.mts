// Projectile presentation hooks for the packed flight and contact events.
declare const volley: {
  warm(): void;
  flight(i: number, t: number): boolean;
  contact(x: number, y: number, z: number, owner: number, id: number): void;
  end(): void;
  reset(): void;
};
export default volley;
