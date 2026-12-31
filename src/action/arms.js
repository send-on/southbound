// The armoury as plain numbers: what each weapon does, with no drawing, so the match server can read it too.
/** dmg per hit, rate per second, mag, spread (hip, aimed) in radians, range with full damage, far end, kick, support hand distance */
export const GUNS = {
  petrel: { name: 'Petrel', kind: 'Pistol', dmg: 21, rate: 4.4, mag: 14, hip: 0.028, ads: 0.008, near: 16, far: 45, climb: 0.22, long: 0, fore: 0, rel: 1.2, zoom: 1.35, tier: 1, ammo: 42, snd: [900, 0.16, 0.5], settle: 8, push: 1.6 },
  skua: { name: 'Skua', kind: 'Submachine gun', dmg: 12, rate: 11.5, mag: 30, hip: 0.04, ads: 0.016, near: 12, far: 38, climb: 0.07, long: 1, fore: 0.22, rel: 1.6, zoom: 1.4, tier: 1, ammo: 90, auto: 1, snd: [1500, 0.1, 0.42], settle: 14, push: 0.8 },
  leopard: { name: 'Leopard', kind: 'Shotgun', dmg: 11, pellets: 9, rate: 1.25, mag: 6, hip: 0.075, ads: 0.055, near: 6, far: 20, climb: 0.5, long: 1, fore: 0.34, rel: 2.1, zoom: 1.25, tier: 2, ammo: 18, snd: [420, 0.3, 0.8], settle: 4, push: 5 },
  orca: { name: 'Orca', kind: 'Assault rifle', dmg: 18, rate: 8.2, mag: 28, hip: 0.036, ads: 0.0075, near: 30, far: 90, climb: 0.1, long: 1, fore: 0.32, rel: 1.9, zoom: 1.65, tier: 2, ammo: 84, auto: 1, snd: [780, 0.15, 0.6], settle: 12, push: 1.3 },
  albatross: { name: 'Albatross', kind: 'Marksman rifle', dmg: 72, rate: 0.95, mag: 5, hip: 0.06, ads: 0.0012, near: 80, far: 200, climb: 0.6, long: 1, fore: 0.36, rel: 2.5, zoom: 3.4, tier: 3, ammo: 15, snd: [300, 0.45, 0.95], settle: 3, push: 5, scope: 1 },
  flare: { name: 'Beacon', kind: 'Flare gun', dmg: 48, rate: 0.8, mag: 1, hip: 0.02, ads: 0.008, near: 60, far: 60, climb: 0.35, long: 0, fore: 0, rel: 1.5, zoom: 1.3, tier: 3, ammo: 6, flare: 1, snd: [600, 0.35, 0.6], settle: 5, push: 4 },
  paddle: { name: 'Zodiac paddle', kind: 'Swing it', dmg: 36, rate: 1.5, melee: 1, tier: 1, long: 1, fore: 0, snd: [300, 0.1, 0.3], push: 6 },
};
export const ITEMS = { ammo: { name: 'Ammunition', tier: 0 }, vest: { name: 'Life vest', tier: 1 }, cocoa: { name: 'Hot chocolate', tier: 0 } };
export const TIERC = [[0.75, 0.85, 0.9], [0.25, 0.75, 1], [0.75, 0.4, 1], [1, 0.62, 0.15]];
const muzzle = { petrel: 0.18, skua: 0.4, leopard: 0.73, orca: 0.68, albatross: 1.0, flare: 0.22, paddle: 1.2 }; export const muzzleOf = (k) => muzzle[k] || 0.3;
