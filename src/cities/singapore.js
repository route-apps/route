import { day } from './util.js';
import { SINGAPORE_PLACES } from './places.js';

// City: Singapore. Trails follow real public paths and park connectors (snapped
// with scripts/snap-trails.mjs); places are real (places.js); sponsored partners are labelled samples.

const TRAILS = [
  {
    id: 'marinabay',
    name: 'Marina Bay Loop',
    area: 'Merlion Park · Esplanade · Helix Bridge · Marina Bay Sands',
    scenery: ['waterfront', 'urban'],
    gainPerKm: 2,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved promenade and bridges the whole way',
    lit: 'Well lit, busy until late',
    loop: true,
    pts: [
      [1.2857, 103.8542], [1.2895, 103.8537], [1.2896, 103.859], [1.2875, 103.8606],
      [1.2838, 103.8595], [1.2791, 103.8571], [1.2841, 103.8538], [1.2857, 103.8542],
    ],
    clues: [
      { km: 0.3, text: 'The half-lion, half-fish statue behind you was unveiled in 1972 and moved to this spot in 2002.' },
      { km: 0.9, text: 'Locals call the spiky domes beside you “the durians”. The arts centre opened in 2002.' },
      { km: 1.6, text: 'The bridge ahead is shaped like a strand of DNA. It opened in 2010.' },
      { km: 2.0, text: 'Look up: a 340 m long sky park rests on top of three hotel towers.' },
    ],
  },
  {
    id: 'sgriver',
    name: 'Singapore River Quays',
    area: 'Boat Quay · Clarke Quay · Robertson Quay · Kim Seng',
    scenery: ['waterfront', 'urban'],
    gainPerKm: 2,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved riverside walkways, some narrow shared stretches',
    lit: 'Well lit',
    loop: false,
    pts: [
      [1.2865, 103.8524], [1.2891, 103.8493], [1.2893, 103.8463],
      [1.2902, 103.8399], [1.2926, 103.8359],
    ],
    clues: [
      { km: 0.1, text: 'This bridge dates from 1869. An old sign on it still bans cattle and horses.' },
      { km: 1.0, text: 'Bumboats once crowded this bend, carrying cargo from ships to the warehouses on the quay.' },
      { km: 2.0, text: 'The bridge ahead is shaped like a traditional cargo boat and covered in painted circles.' },
    ],
  },
  {
    id: 'eastcoast',
    name: 'East Coast Park',
    area: 'Fort Road · Big Splash · Marine Cove · Bedok Jetty',
    scenery: ['beach', 'waterfront', 'park'],
    gainPerKm: 1,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Flat paved park connector, separate cycling and jogging tracks',
    lit: 'Lit along the whole park',
    loop: false,
    pts: [
      [1.2985, 103.887], [1.2979, 103.9004], [1.3009, 103.9123], [1.3069, 103.9349], [1.3076, 103.9414],
    ],
    clues: [
      { km: 1.0, text: 'This whole park sits on land reclaimed from the sea from the 1960s onwards.' },
      { km: 3.0, text: 'The ships on the horizon are waiting at one of the busiest anchorages in the world.' },
      { km: 5.5, text: 'Ahead, a jetty stretches into the sea. It is a favourite spot for night fishing.' },
    ],
  },
  {
    id: 'southernridges',
    name: 'Southern Ridges',
    area: 'Mount Faber · Henderson Waves · Forest Walk · Kent Ridge',
    scenery: ['park', 'hills', 'rainforest'],
    gainPerKm: 20,
    terrain: 'rough', // difficulty surface class: smooth | trail | rough
    surface: 'Boardwalks, elevated walkways, steep park paths and long flights of stairs',
    lit: 'Lit on the bridges, dark on the forest trails after 7 pm',
    loop: false,
    pts: [
      [1.2718, 103.8175], [1.2761, 103.8154], [1.2778, 103.8126], [1.2802, 103.8024],
      [1.2791, 103.7991], [1.2832, 103.7909],
    ],
    clues: [
      { km: 0.6, text: 'The wave-shaped bridge ahead is the highest footbridge in the country, 36 m above the road.' },
      { km: 2.2, text: 'You are on a steel walkway that runs through the forest canopy.' },
      { km: 4.0, text: 'In February 1942, soldiers made a last stand against the invasion on the hill ahead.' },
    ],
  },
  {
    id: 'railcorridor',
    name: 'Rail Corridor',
    area: 'Hillview · Bukit Timah Station · Holland · Ghim Moh',
    scenery: ['park', 'rainforest'],
    gainPerKm: 5,
    terrain: 'trail', // difficulty surface class: smooth | trail | rough
    surface: 'Wide gravel and compacted earth trail, muddy after rain',
    lit: 'Partly lit — bring a light after dark',
    loop: false,
    pts: [
      [1.3592, 103.7677], [1.3368, 103.7811], [1.3345, 103.7811], [1.3106, 103.7893],
    ],
    clues: [
      { km: 1.5, text: 'Trains to Malaysia ran along this line until 2011. Now it belongs to walkers and cyclists.' },
      { km: 2.6, text: 'You are crossing one of two steel truss bridges kept from the old railway.' },
      { km: 3.0, text: 'The small station beside you was built in 1932.' },
    ],
  },
  {
    id: 'coastride',
    name: 'Bay to East Coast',
    area: 'Marina Bay · Gardens by the Bay · Tanjong Rhu · East Coast Park',
    scenery: ['waterfront', 'beach', 'park', 'urban'],
    gainPerKm: 2,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved park connectors, a few short road crossings',
    lit: 'Mostly lit',
    loop: false,
    pts: [
      [1.2857, 103.8542], [1.2895, 103.8537], [1.2896, 103.859], [1.2875, 103.8606],
      [1.2814, 103.8726], [1.2884, 103.8696], [1.2982, 103.8708], [1.2985, 103.887],
      [1.2979, 103.9004], [1.3009, 103.9123], [1.3069, 103.9349], [1.3076, 103.9414],
    ],
    clues: [
      { km: 0.9, text: 'Locals call the spiky domes beside you “the durians”. The arts centre opened in 2002.' },
      { km: 5.0, text: 'The dam ahead turned the bay into a freshwater reservoir in 2008.' },
      { km: 10, text: 'The domed stadium across the water has a roof that can close in about 20 minutes.' },
      { km: 14, text: 'This whole park sits on land reclaimed from the sea from the 1960s onwards.' },
    ],
  },
];

// Made-up sponsored partners, kept as clearly labelled samples so the sponsored flow and business demo work.
// tier: 'route' (sponsored stop) | 'destination' (sponsored destination). Real places come from places.js.
const SAMPLES = [
  { sample: true, id: 'sg-baylight', name: 'Baylight Coffee Bar', type: 'cafe', pos: [1.2900, 103.8550], rating: 4.6, open: 7, close: 22, bike: true, capacity: 20, washroom: true, water: true, tier: 'destination', offer: 'Free iced kopi after a completed route', perk: 'Bike rack and water refill' },
  { sample: true, id: 'sg-helixjuice', name: 'Helix Juice Co.', type: 'cafe', pos: [1.2848, 103.8600], rating: 4.4, open: 8, close: 21, bike: true, capacity: 10, washroom: false, water: true, tier: 'route', offer: 'Free coconut water top-up', perk: 'Cold drinks halfway round the bay' },
  { sample: true, id: 'sg-quaykopi', name: 'Old Quay Kopitiam', type: 'cafe', pos: [1.2872, 103.8502], rating: 4.5, open: 6, close: 18, bike: true, capacity: 30, washroom: true, water: true, tier: 'route', offer: 'Kaya toast set for S$4', perk: 'Shophouse seating by the river' },
  { sample: true, id: 'sg-riverbrew', name: 'Riverside Brewworks', type: 'bar', pos: [1.2896, 103.8457], rating: 4.4, open: 12, close: 24, bike: true, capacity: 50, washroom: true, water: true, tier: 'destination', offer: 'Free tasting paddle for groups of 4+', perk: 'Group tables on the quay' },
  { sample: true, id: 'sg-kimseng', name: 'Kim Seng Kitchen', type: 'restaurant', pos: [1.2929, 103.8364], rating: 4.5, open: 8, close: 22, bike: true, capacity: 40, washroom: true, water: true, tier: 'destination', offer: 'Runner’s brunch for S$15', perk: 'Big tables for groups' },
  { sample: true, id: 'sg-seabreeze', name: 'Seabreeze Café', type: 'cafe', pos: [1.2989, 103.8875], rating: 4.4, open: 7, close: 20, bike: true, capacity: 18, washroom: true, water: true, tier: 'route', offer: '$1 off any drink', perk: 'Bike pump and water refill' },
  { sample: true, id: 'sg-cove', name: 'Cove Pancake House', type: 'restaurant', pos: [1.3014, 103.9124], rating: 4.6, open: 8, close: 22, bike: true, capacity: 45, washroom: true, water: true, tier: 'destination', offer: 'Free pancake stack for groups of 4+', perk: 'Bike corral by the door' },
  { sample: true, id: 'sg-jetty', name: 'Jetty Tap House', type: 'bar', pos: [1.3080, 103.9405], rating: 4.4, open: 12, close: 24, bike: true, capacity: 40, washroom: true, water: true, tier: 'destination', offer: 'Second pint on us for groups of 4+', perk: 'Secure bike parking' },
  { sample: true, id: 'sg-lookout', name: 'Hilltop Lookout Café', type: 'cafe', pos: [1.2720, 103.8182], rating: 4.5, open: 8, close: 21, bike: false, capacity: 30, washroom: true, water: true, tier: 'destination', offer: 'Free coffee after a completed climb', perk: 'Harbour views from the top' },
  { sample: true, id: 'sg-wavesbake', name: 'Waves Bakery', type: 'bakery', pos: [1.2766, 103.8160], rating: 4.4, open: 7, close: 18, bike: true, capacity: 10, washroom: false, water: true, tier: 'route', offer: '20% off any bun', perk: 'Water refill before the bridge' },
  { sample: true, id: 'sg-ridgeline', name: 'Ridgeline Kitchen', type: 'restaurant', pos: [1.2836, 103.7913], rating: 4.3, open: 10, close: 21, bike: true, capacity: 35, washroom: true, water: true, tier: 'destination', offer: 'Free iced tea with any main', perk: 'Air-conditioned recovery' },
  { sample: true, id: 'sg-oldline', name: 'Old Line Coffee', type: 'cafe', pos: [1.3587, 103.7682], rating: 4.6, open: 7, close: 19, bike: true, capacity: 20, washroom: true, water: true, tier: 'destination', offer: 'Free cold brew after a completed route', perk: 'Starts right at the trailhead' },
  { sample: true, id: 'sg-station', name: 'Station Bakery', type: 'bakery', pos: [1.3340, 103.7816], rating: 4.5, open: 7, close: 17, bike: true, capacity: 12, washroom: true, water: true, tier: 'route', offer: 'Free kaya bun with any drink', perk: 'Water refill + bike pump' },
];

// Sample coaches (made up for the demo). Real coaches sign up with a coach account and get verified.
const COACHES = [
  { id: 'hiro', name: 'Coach Hiro T.', activity: 'run', bio: 'Form, cadence and running well in the heat.', specialties: ['Beginners', 'Form', 'Heat running'], certs: ['Singapore Athletics Level 1 Coach', 'CPR + AED'], years: 7, sample: true },
  { id: 'kemi', name: 'Coach Kemi A.', activity: 'run', bio: 'Strength and hill work for runners chasing a PB.', specialties: ['Hills', '10K', 'Strength'], certs: ['World Athletics Coaching Certificate', 'CPR + AED'], years: 9, sample: true },
  { id: 'aisha', name: 'Aisha R.', kind: 'pt', trainsAt: 'outdoors', activity: 'run', bio: 'Outdoor strength and conditioning that works in the heat.', specialties: ['Strength', 'Conditioning', 'Heat training'], certs: ['ACE Certified Personal Trainer', 'CPR + AED'], years: 5, sample: true },
  { id: 'wei', name: 'Coach Wei L.', kind: 'club', club: 'Kopi Run Club', activity: 'run', bio: 'Runs Kopi Run Club\'s coached Wednesdays and keeps every pace group together.', specialties: ['Group runs', 'Pacing', 'First 10K'], certs: ['Singapore Athletics coaching certificate', 'CPR + AED'], years: 3, sample: true },
];

const CLUBS = [
  { id: 'sg-kopirun', name: 'Kopi Run Club', activity: 'run', privacy: 'public', members: 268, pace: '5:15–6:00/km', blurb: 'Dawn runs before the heat, then kopi.' },
  { id: 'sg-bayriders', name: 'Bay Riders', activity: 'ride', privacy: 'public', members: 175, pace: '22–26 km/h', blurb: 'No-drop rides along the park connectors.' },
  { id: 'sg-sunrise', name: 'Sunrise Striders', activity: 'run', privacy: 'public', members: 96, pace: '6:30–7:30/km', blurb: 'Beginner-friendly, walk breaks welcome.' },
  { id: 'sg-ridgerunners', name: 'Ridge Runners', activity: 'run', privacy: 'private', members: 38, pace: '4:30–5:15/km', blurb: 'Hill repeats on the Southern Ridges.' },
];

const EVENTS = [
  { id: 'sg-e1', recurring: 'weekly', title: 'Sunday Marina Bay 4K', activity: 'run', trail: 'marinabay', distance: 4, start: day(((7 - new Date().getDay()) % 7) || 7, 7), pace: '5:30–6:15/km', level: 'All levels', club: 'sg-kopirun', end: 'sg-baylight', sponsored: true, spots: 40, going: 27, interests: ['social', 'city'] },
  { id: 'sg-e2', recurring: 'monthly', title: 'East Coast Brunch Ride', activity: 'ride', trail: 'coastride', distance: 13, start: day(2, 8, 30), pace: '20–24 km/h', level: 'Intermediate', club: 'sg-bayriders', end: 'sg-cove', sponsored: true, price: 15, description: 'Entry includes brunch at the finish.', spots: 25, going: 16, interests: ['food', 'beach'] },
  { id: 'sg-e3', title: 'Southern Ridges Hill Session', activity: 'run', trail: 'southernridges', distance: 5, start: day(1, 18, 30), pace: '4:45–5:15/km', level: 'Advanced', club: 'sg-ridgerunners', end: 'sg-ridgeline', sponsored: true, spots: 15, going: 10, interests: ['hills', 'training'] },
  { id: 'sg-e4', recurring: 'weekly', title: 'River Quays Easy Run', activity: 'run', trail: 'sgriver', distance: 3, start: day(3, 19), pace: '6:30–7:30/km', level: 'Beginner', club: 'sg-sunrise', end: 'sg-kimseng', sponsored: true, spots: 30, going: 12, interests: ['social', 'city'] },
  { id: 'sg-e5', recurring: 'monthly', title: 'Rail Corridor Trail Run', activity: 'run', trail: 'railcorridor', distance: 6, start: day(5, 7), pace: '5:45–6:30/km', level: 'Intermediate', club: 'sg-kopirun', end: 'ghimmoh', sponsored: false, spots: 24, going: 15, interests: ['nature', 'trail'] },
  { id: 'sg-e6', recurring: 'weekly', title: 'East Coast Sunset Hawker Run', activity: 'run', trail: 'eastcoast', distance: 6, start: day(6, 18), pace: '6:00–6:45/km', level: 'All levels', club: 'sg-sunrise', end: 'eclagoon', sponsored: false, spots: 30, going: 18, interests: ['food', 'beach'] },
  // Sample paid events: classes by (sample) verified coaches.
  { id: 'c-s1', recurring: 'weekly', kind: 'instructional', title: 'Marina Bay Form & Cadence', activity: 'run', trail: 'marinabay', distance: 4, start: day(3, 7), pace: 'Any pace', level: 'Beginner', host: 'Coach Hiro T.', coachId: 'hiro', hostVerified: true, end: 'merlion', spots: 15, going: 9, price: 20, description: 'Running form, cadence and breathing, before the heat.' },
  { id: 'c-s2', recurring: 'weekly', kind: 'instructional', title: 'Southern Ridges Hill Repeats', activity: 'run', trail: 'southernridges', distance: 5, start: day(5, 18, 30), pace: '4:45–5:30/km', level: 'Advanced', host: 'Coach Kemi A.', coachId: 'kemi', hostVerified: true, end: 'henderson', spots: 12, going: 6, price: 25, description: 'Structured hill repeats on the ridge, coached.' },
  { id: 'c-s3', recurring: 'weekly', kind: 'instructional', title: 'Marina Bay Strength & Run', activity: 'run', trail: 'marinabay', distance: 3, start: day(2, 7), pace: 'Any pace', level: 'All levels', host: 'Aisha R.', coachId: 'aisha', hostVerified: true, end: 'sg-baylight', spots: 12, going: 7, price: 25, description: 'Short runs between strength stations, before the heat, led by a certified personal trainer.' },
  { id: 'c-s4', recurring: 'weekly', kind: 'instructional', title: 'Kopi Run Club Coached Wednesday', activity: 'run', trail: 'eastcoast', distance: 6, start: day(4, 18, 30), pace: '5:15–7:00/km', level: 'All levels', host: 'Coach Wei L.', coachId: 'wei', hostVerified: true, club: 'sg-kopirun', end: 'eclagoon', spots: 25, going: 14, price: 8, description: 'A coached club run in pace groups along East Coast Park, finishing at the hawker centre.' },
];

// Sample members for pace matching
const MEMBERS = [
  ['Wei Ling', 5.7], ['Arjun', 5.4], ['Nurul', 6.2], ['Marcus', 5.9], ['Mei', 6.5], ['Haziq', 5.6],
  ['Priya', 6.0], ['Jun Jie', 5.2], ['Siti', 6.4], ['Ryan', 5.8], ['Aisyah', 6.1], ['Kai', 5.5],
].map(([name, pace]) => ({ name, pace }));

export default {
  id: 'singapore',
  name: 'Singapore',
  host: 'route-sg', // route-sg.vercel.app opens here
  center: [1.315, 103.855],
  zoom: 12,
  currency: 'S$',
  scenery: ['waterfront', 'park', 'beach', 'urban', 'hills', 'rainforest'],
  destTypes: ['hawker', 'cafe', 'bakery', 'restaurant', 'bar', 'gallery', 'viewpoint', 'landmark'],
  join: {},
  trails: TRAILS,
  businesses: [...SINGAPORE_PLACES, ...SAMPLES],
  clubs: CLUBS,
  coaches: COACHES,
  events: EVENTS,
  members: MEMBERS,
};
