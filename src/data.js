import { approvedVenues } from './applications.js';
import vancouver from './cities/vancouver.js';
import singapore from './cities/singapore.js';

// Each city brings its own trails, partner businesses, clubs, events and members.
export const CITIES = { vancouver, singapore };
export const CITY_LIST = Object.values(CITIES);
export const DEFAULT_CITY = 'vancouver';

/** A city, plus any partner venues RŌUTE staff have approved. */
export const getCity = (id) => {
  const c = CITIES[id] ?? CITIES[DEFAULT_CITY];
  const extra = approvedVenues(c.id);
  return extra.length ? { ...c, businesses: [...c.businesses, ...extra] } : c;
};

/** The city a site address belongs to (e.g. route-sg.vercel.app → singapore), or null. */
export const cityForHost = (hostname) => CITY_LIST.find((c) => hostname.split('.')[0] === c.host)?.id ?? null;

export const TYPE_LABELS = { cafe: 'Café', hawker: 'Hawker centre', bakery: 'Bakery', restaurant: 'Restaurant', bar: 'Bar', market: 'Market', gallery: 'Gallery or museum', viewpoint: 'Viewpoint or beach', landmark: 'Landmark', icecream: 'Ice cream', park: 'Park or garden', activity: 'Activity', saved: 'Saved place' };

/** "End at" choices for a city, always ending with "Anywhere good". */
export const destTypesFor = (city) => [...city.destTypes.map((id) => ({ id, label: TYPE_LABELS[id] })), { id: 'any', label: 'Anywhere good' }];
