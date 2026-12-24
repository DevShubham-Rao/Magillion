/**
 * The Planeswalk
 * ==============
 *
 * Your running score for the day carries your spark outward, plane by plane,
 * from Dominaria toward the Blind Eternities. `reach` is the total that
 * lands you on a plane. Seven commons stay near home; a run of forgotten
 * cards walks you off the edge of the Multiverse.
 */

export interface Plane {
  id: string;
  name: string;
  /** Running total (points) that reaches this plane. */
  reach: number;
  /** One line of flavor, shown when you arrive. */
  line: string;
  accent: string;
  /** Color the backdrop art fades into. */
  shade: string;
  /** A card whose painting shows this plane. Loaded from Scryfall and credited wherever it appears. */
  art: { id: string; card: string; artist: string; page: string };
}

export const planeArtUrl = ({ art: { id } }: Plane) => `https://cards.scryfall.io/art_crop/front/${id[0]}/${id[1]}/${id}.jpg`;
export const planeArtPage = ({ art }: Plane) => `https://scryfall.com/card/${art.page}`;

export const PLANES: readonly Plane[] = [
  {
    id: 'dominaria',
    name: 'Dominaria',
    reach: 0,
    line: 'Where every walk begins.',
    accent: '#C8AA6E',
    shade: '#0b0d13',
    art: { id: 'ed4f4210-9871-4cec-9b46-100c80f93cd4', card: 'Academy at Tolaria West', artist: 'James Paick', page: 'opca/9' },
  },
  {
    id: 'ravnica',
    name: 'Ravnica',
    reach: 300,
    line: 'A city that covers the whole world.',
    accent: '#9BB3D6',
    shade: '#0a0c12',
    art: { id: '87a6b20d-93f8-4af4-936c-11606e9efd87', card: 'Undercity Reaches', artist: 'Stephan Martiniere', page: 'moc/163' },
  },
  {
    id: 'theros',
    name: 'Theros',
    reach: 700,
    line: 'Where belief gives the gods their shape.',
    accent: '#E8C872',
    shade: '#090b17',
    art: { id: 'd8da872d-55e0-4596-ba8e-f9ff7b2c0a86', card: 'Nyx', artist: 'Piotr Dura', page: 'moc/61' },
  },
  {
    id: 'innistrad',
    name: 'Innistrad',
    reach: 1200,
    line: 'Bolt the door before the moon rises.',
    accent: '#B9C4D4',
    shade: '#07090d',
    art: { id: 'c31b0240-38c7-4f0b-a851-cbfdfee9d193', card: 'Stensia', artist: 'Vincent Proce', page: 'moc/159' },
  },
  {
    id: 'zendikar',
    name: 'Zendikar',
    reach: 1800,
    line: 'Even the land is trying to kill you.',
    accent: '#6FBF8E',
    shade: '#060c0a',
    art: { id: '46daa243-7c4e-4b0c-8ec2-e70cba8e72c3', card: 'Murasa', artist: 'Jung Park', page: 'opca/53' },
  },
  {
    id: 'kamigawa',
    name: 'Kamigawa',
    reach: 2500,
    line: 'Spirits, steel and neon light.',
    accent: '#E86F8E',
    shade: '#09060c',
    art: { id: '6d37cf73-e128-4367-b030-313d987fda7a', card: 'Towashi', artist: 'Kamila Szutenberg', page: 'moc/67' },
  },
  {
    id: 'kaldheim',
    name: 'Kaldheim',
    reach: 3300,
    line: 'Ten realms on the branches of the World Tree.',
    accent: '#8FD3E8',
    shade: '#050a0f',
    art: { id: '2a098e3b-00e7-48d5-bc0d-f153e7cc5dfd', card: 'Littjara', artist: 'Jonas De Ro', page: 'moc/56' },
  },
  {
    id: 'new-phyrexia',
    name: 'New Phyrexia',
    reach: 4200,
    line: 'Everything here is being perfected.',
    accent: '#A4D65E',
    shade: '#060805',
    art: { id: '1a4238ce-2a8f-404f-a893-9bb8b3f26835', card: 'Norn’s Seedcore', artist: 'Alexander Forssberg', page: 'moc/60' },
  },
  {
    id: 'ulgrotha',
    name: 'Ulgrotha',
    reach: 5200,
    line: 'Hardly anyone remembers this plane exists.',
    accent: '#C98A5A',
    shade: '#090605',
    art: { id: '0b8a0cad-92df-45a1-a3cc-561be2f06778', card: 'The Dark Barony', artist: 'Pete Venters', page: 'opca/19' },
  },
  {
    id: 'blind-eternities',
    name: 'The Blind Eternities',
    reach: 6300,
    line: 'Past every plane, where only the rarest sparks drift.',
    accent: '#F2D5FF',
    shade: '#030206',
    art: { id: '3261c7e6-45be-44d1-8855-026359ba0ae7', card: 'Transcendent Message', artist: 'Liiga Smilshkalne', page: 'mom/83' },
  },
];

export interface PlanarPosition {
  plane: Plane;
  index: number;
  next: Plane | null;
  /** 0–1 along the path from this plane to the next. */
  progress: number;
  /** 0–1 along the whole walk, for drawing the spark. */
  depth: number;
}

export function planarPosition(total: number): PlanarPosition {
  let index = 0;
  for (let i = 0; i < PLANES.length; i++) if (total >= (PLANES[i] as Plane).reach) index = i;
  const plane = PLANES[index] as Plane;
  const next = PLANES[index + 1] ?? null;
  const progress = next ? Math.min(1, Math.max(0, (total - plane.reach) / (next.reach - plane.reach))) : 1;
  const depth = Math.min(1, (index + (next ? progress : 0)) / (PLANES.length - 1));
  return { plane, index, next, progress, depth };
}
