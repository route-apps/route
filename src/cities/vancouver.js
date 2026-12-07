import { day } from './util.js';
import { VANCOUVER_PLACES } from './places.js';
import SNAPPED from '../snapped.json' with { type: 'json' };

// City: Vancouver, focused on UBC campus and the shore east to the Burrard Bridge.
// Trails follow real paths (traced with BRouter on OpenStreetMap, stored in snapped.json);
// places are real (places.js); sponsored partners are labelled samples.

// A light copy of the real path, so clue distances line up with the traced line.
const pts = (id) => SNAPPED[id].filter((_, i, a) => i % 4 === 0 || i === a.length - 1);

const TRAILS = [
  {
    id: 'seaside',
    name: 'Burrard Bridge to UBC Seaside',
    area: 'Vanier Park · Kits Beach · Jericho · Spanish Banks · UBC',
    scenery: ['waterfront', 'beach', 'culture', 'mountain views', 'hills'],
    gainPerKm: 7,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved seaside path, packed gravel past Jericho, then a long climb up to campus',
    lit: 'Lit to Jericho, dark beyond',
    loop: false,
    pts: pts('seaside'),
    clues: [
      { km: 1.0, text: 'The museum beside you keeps the St. Roch, the first ship to sail the Northwest Passage from west to east.' },
      { km: 1.7, text: 'Next to the beach: Canada’s longest outdoor saltwater pool, 137 m long.' },
      { km: 4.4, text: 'The small white building on your left is the city’s oldest. It came here on a barge in 1930.' },
      { km: 5.4, text: 'This beach was an air force seaplane base for decades before it became a park.' },
      { km: 7.2, text: 'Spanish Banks is named for a 1792 meeting between Spanish and British explorers out in this bay.' },
      { km: 10.4, text: 'Last climb: the rose garden at the top looks straight across to the North Shore mountains.' },
    ],
  },
  {
    id: 'kits',
    name: 'Kits to Spanish Banks',
    area: 'Kitsilano · Jericho · Locarno · Spanish Banks',
    scenery: ['beach', 'waterfront', 'park'],
    gainPerKm: 4,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved path, then packed gravel west of Jericho',
    lit: 'Lit to Jericho, dark beyond',
    loop: false,
    pts: [
      [49.2745, -123.153], [49.2738, -123.158], [49.273, -123.1645], [49.2715, -123.172],
      [49.2712, -123.18], [49.272, -123.188], [49.2725, -123.195], [49.2728, -123.2005],
      [49.273, -123.2055], [49.2745, -123.212], [49.2762, -123.2195],
    ],
    clues: [
      { km: 0.6, text: 'Beside you: Canada’s longest outdoor saltwater pool, 137 m long.' },
      { km: 3.0, text: 'This beach was a seaplane base for decades before it became a park.' },
      { km: 5.0, text: 'Low tide here can reveal sand flats stretching hundreds of metres out.' },
    ],
  },
  {
    id: 'ubccampus',
    name: 'UBC Campus Culture Loop',
    area: 'Main Mall · Rose Garden · MOA · Nitobe · Beaty · University Village',
    scenery: ['campus', 'culture', 'gardens', 'mountain views'],
    gainPerKm: 4,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved campus paths and quiet malls',
    lit: 'Well lit',
    loop: true,
    pts: pts('ubccampus'),
    clues: [
      { km: 0.25, text: 'The white statue is a copy of the one raised in Tiananmen Square in 1989. Students put it up here in 1991.' },
      { km: 0.8, text: 'Look north from the roses: Howe Sound and the North Shore mountains.' },
      { km: 1.0, text: 'The museum ahead was designed by Arthur Erickson to echo the post-and-beam houses of the Northwest Coast.' },
      { km: 1.5, text: 'Behind this wall is a Japanese garden named after Inazō Nitobe, who hoped to be a bridge across the Pacific.' },
      { km: 2.4, text: 'Inside the building on your right hangs a 26 m blue whale skeleton.' },
      { km: 2.8, text: 'This pole was carved by Haida master carver 7idansuu and raised in 2017.' },
    ],
  },
  {
    id: 'pacificspirit',
    name: 'Pacific Spirit Forest Loop',
    area: 'Camosun Bog · Pacific Spirit Regional Park',
    scenery: ['forest', 'park'],
    gainPerKm: 6,
    terrain: 'trail', // difficulty surface class: smooth | trail | rough
    surface: 'Packed forest trails, muddy after rain, with a boardwalk at the bog',
    lit: 'Not lit: daylight only',
    loop: true,
    pts: pts('pacificspirit'),
    clues: [
      { km: 0.3, text: 'The bog beside you has been building peat for thousands of years.' },
      { km: 4.5, text: 'You are deep in a regional park with more than 70 km of trails, protected since 1989.' },
    ],
  },
  {
    id: 'spanishclimb',
    name: 'Spanish Banks Cliff Climb',
    area: 'Spanish Banks West · Acadia Beach · UBC Rose Garden',
    scenery: ['beach', 'hills', 'mountain views'],
    gainPerKm: 22,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Flat beach path, then a steep road climb to campus',
    lit: 'Dark until the campus',
    loop: false,
    pts: pts('spanishclimb'),
    clues: [
      { km: 1.4, text: 'Acadia Beach is the last of the city beaches before the cliffs.' },
      { km: 3.3, text: 'Almost at the top. The rose garden is your reward.' },
    ],
  },
  {
    id: 'marinedrive',
    name: 'Marine Drive Peninsula Loop',
    area: 'Spanish Banks · MOA · Old Marine Drive · Wesbrook · Pacific Spirit',
    scenery: ['waterfront', 'forest', 'campus', 'hills', 'mountain views'],
    gainPerKm: 8,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Road shoulder and bike lanes; busy in places',
    lit: 'Partly lit',
    loop: true,
    pts: pts('marinedrive'),
    clues: [
      { km: 3.4, text: 'The museum on the cliff holds one of the world’s great collections of Northwest Coast art.' },
      { km: 6.9, text: 'Below you the Fraser River’s North Arm meets the Strait of Georgia.' },
      { km: 8.4, text: 'Simon Fraser reached the mouth of this river in 1808.' },
      { km: 9.3, text: 'The apple trees here were grown from Isaac Newton’s own tree.' },
    ],
  },
  {
    id: 'botanical',
    name: 'Botanical Garden & Thunderbird Loop',
    area: 'Wesbrook Village · UBC Botanical Garden · Totem Park · Thunderbird',
    scenery: ['gardens', 'forest', 'campus'],
    gainPerKm: 5,
    terrain: 'smooth', // difficulty surface class: smooth | trail | rough
    surface: 'Paved paths and garden trails',
    lit: 'Mostly lit',
    loop: true,
    pts: pts('botanical'),
    clues: [
      { km: 1.3, text: 'This is Canada’s oldest university botanical garden, started in 1916.' },
      { km: 1.8, text: 'From the lookout, the Strait of Georgia opens up to the west.' },
      { km: 3.2, text: 'This pole was carved by Haida master carver 7idansuu and raised in 2017.' },
    ],
  },
  {
    id: 'wreckbeach',
    name: 'Wreck Beach Stairs',
    area: 'Trail 6 · Wreck Beach',
    scenery: ['beach', 'forest', 'hills'],
    gainPerKm: 50,
    terrain: 'rough', // difficulty surface class: smooth | trail | rough
    steep: { grade: 25, rise: 100 }, // used until real heights load
    surface: 'A long wooden staircase down the cliff and back up',
    lit: 'Not lit: daylight only',
    loop: false,
    pts: pts('wreckbeach'),
    clues: [
      { km: 0.8, text: 'You made it down. The way back up is the workout. The beach is clothing-optional.' },
    ],
  },
];

// The food streets: from the Burrard Bridge along West 4th to Alma, and back along West Broadway (~9.5 km).
TRAILS.push({
  id: 'kitsfood',
  name: 'West 4th & Broadway Food Loop',
  area: 'Kits Point · West 4th Ave · Alma · West Broadway',
  scenery: ['urban', 'culture'],
  gainPerKm: 6,
  terrain: 'smooth', // difficulty surface class: smooth | trail | rough
  surface: 'City sidewalks with plenty of street crossings',
  lit: 'Well lit',
  loop: true,
  pts: pts('kitsfood'),
  clues: [
    { km: 2.0, text: 'In the 1960s this stretch of West 4th was the centre of Vancouver’s counterculture.' },
  ],
});

// Point Grey Village: from Alma along West 10th and up University Boulevard to campus (~5.5 km).
TRAILS.push({
  id: 'pointgrey',
  name: 'Point Grey Village to UBC',
  area: 'Alma · West 10th Ave · Point Grey Village · University Blvd',
  scenery: ['urban', 'campus'],
  gainPerKm: 8,
  terrain: 'smooth', // difficulty surface class: smooth | trail | rough
  surface: 'Sidewalks, then the wide path beside University Boulevard',
  lit: 'Well lit',
  loop: false,
  pts: pts('pointgrey'),
  clues: [
    { km: 3.5, text: 'The boulevard ahead runs between the forest of Pacific Spirit park and the university golf course.' },
  ],
});

// Long ride: Burrard Bridge out along the beaches, round the peninsula on Marine Drive, and back (~30 km).
TRAILS.push({
  id: 'peninsula',
  name: 'Bridge to Peninsula Grand Loop',
  area: 'Burrard Bridge · Kits · Spanish Banks · Marine Drive · UBC · and back',
  scenery: ['waterfront', 'beach', 'forest', 'campus', 'hills', 'mountain views'],
  gainPerKm: 6,
  terrain: 'smooth', // difficulty surface class: smooth | trail | rough
  surface: 'Seaside path and road shoulder; busy on Marine Drive',
  lit: 'Partly lit',
  loop: true,
  pts: pts('peninsula'),
  clues: [
    { km: 1.0, text: 'The museum beside you keeps the St. Roch, the first ship to sail the Northwest Passage from west to east.' },
    { km: 5.4, text: 'This beach was an air force seaplane base for decades before it became a park.' },
    { km: 10.8, text: 'The museum on the cliff holds one of the world’s great collections of Northwest Coast art.' },
    { km: 15.8, text: 'Simon Fraser reached the mouth of this river in 1808.' },
    { km: 25, text: 'Back along the beaches. Downtown is straight ahead across the bay.' },
  ],
});

// Made-up sponsored partners, kept as clearly labelled samples so the sponsored flow and business demo work.
// tier: 'route' (sponsored stop) | 'destination' (sponsored destination). Real places come from places.js.
const SAMPLES = [
  { sample: true, id: 'tidewater', name: 'Tidewater Coffee Co.', type: 'cafe', pos: [49.27745, -123.2229], rating: 4.7, open: 6, close: 18, bike: true, capacity: 20, washroom: true, water: true, tier: 'destination', offer: 'Free drip coffee after a completed route', perk: 'Reserved long table for groups on Saturdays' },
  { sample: true, id: 'harbourcrust', name: 'Point Grey Crust Bakery', type: 'bakery', pos: [49.27185, -123.1927], rating: 4.6, open: 7, close: 17, bike: true, capacity: 8, washroom: false, water: true, tier: 'route', offer: '20% off any pastry', perk: 'Free water refill station' },
  { sample: true, id: 'saltline', name: 'Saltline Kitchen', type: 'restaurant', pos: [49.2729, -123.159], rating: 4.5, open: 8, close: 22, bike: true, capacity: 30, washroom: true, water: true, tier: 'destination', offer: 'Runner’s breakfast for $12', perk: 'Bike corral for 25' },
  { sample: true, id: 'domeroast', name: 'Thunderbird Roasters', type: 'cafe', pos: [49.26075, -123.2486], rating: 4.8, open: 6, close: 17, bike: true, capacity: 15, washroom: true, water: true, tier: 'route', offer: 'Free cold brew top-up', perk: 'Water refill + bike pump' },
  { sample: true, id: 'villagebrew', name: 'Wesbrook Brewhouse', type: 'bar', pos: [49.25495, -123.2361], rating: 4.4, open: 11, close: 23, bike: true, capacity: 40, washroom: true, water: true, tier: 'destination', offer: 'Second pint on us for groups of 4+', perk: 'Group patio booking' },
  { sample: true, id: 'jerichojuice', name: 'Jericho Juice Shack', type: 'cafe', pos: [49.2742, -123.1993], rating: 4.5, open: 8, close: 18, bike: true, capacity: 10, washroom: false, water: true, tier: 'route', offer: 'Free electrolyte shot', perk: 'Free samples on Sunday mornings' },
  { sample: true, id: 'banksbistro', name: 'Banks Beach Bistro', type: 'restaurant', pos: [49.2767, -123.2173], rating: 4.1, open: 10, close: 20, bike: false, capacity: 12, washroom: true, water: false, tier: 'destination', offer: '15% off lunch', perk: 'Beachfront seating' },
  { sample: true, id: 'summitcafe', name: 'Clifftop Garden Café', type: 'cafe', pos: [49.27035, -123.2549], rating: 4.6, open: 8, close: 17, bike: true, capacity: 25, washroom: true, water: true, tier: 'destination', offer: 'Free coffee with a completed climb', perk: 'View over Howe Sound' },
  { sample: true, id: 'scoop', name: 'Scoop & Stride Creamery', type: 'icecream', pos: [49.2552, -123.2391], rating: 4.7, open: 12, close: 21, bike: true, capacity: 14, washroom: false, water: true, tier: 'destination', offer: 'Free extra scoop after a run', perk: 'Water bowl for dogs' },
  { sample: true, id: 'shipwright', name: 'Shipwright Ales', type: 'bar', pos: [49.27365, -123.1603], rating: 4.6, open: 12, close: 23, bike: true, capacity: 45, washroom: true, water: true, tier: 'destination', offer: 'Free tasting flight for groups', perk: 'Secure bike racks' },
  { sample: true, id: 'moodycoffee', name: 'Bog Trail Coffee', type: 'cafe', pos: [49.2548, -123.1985], rating: 4.4, open: 7, close: 17, bike: true, capacity: 12, washroom: true, water: true, tier: 'route', offer: '$1 off any drink', perk: 'Water refill' },
];

// Sample coaches (made up for the demo). Real coaches sign up with a coach account and get verified.
const COACHES = [
  { id: 'maya', name: 'Coach Maya L.', activity: 'run', bio: 'Track and road coach focused on efficient form and smart pacing.', specialties: ['Intervals', '5K–half marathon', 'Form'], certs: ['Athletics Canada / NCCP Run Coach', 'Standard First Aid & CPR'], years: 8, sample: true },
  { id: 'dev', name: 'Coach Dev P.', activity: 'run', bio: 'Helps new runners build confidence on hills and trails.', specialties: ['Beginners', 'Hills', 'Trail'], certs: ['RRCA Certified Running Coach', 'Wilderness First Aid'], years: 5, sample: true },
  { id: 'elena', name: 'Coach Elena R.', activity: 'ride', bio: 'Group-ride skills and safe riding in traffic.', specialties: ['Pacelines', 'Bike handling', 'Commuting'], certs: ['Cycling Canada Community Coach', 'Standard First Aid & CPR'], years: 6, sample: true },
  { id: 'priya', name: 'Priya S.', kind: 'pt', trainsAt: 'both', activity: 'run', bio: 'Strength and mobility for runners, outdoors by the water or in the gym.', specialties: ['Strength for runners', 'Mobility', 'Injury comeback'], certs: ['NASM Certified Personal Trainer', 'Standard First Aid & CPR'], years: 6, sample: true },
  { id: 'jonah', name: 'Coach Jonah K.', kind: 'club', club: 'Dawn Patrol Runners', activity: 'run', bio: 'Leads Dawn Patrol\'s weekday sessions and helps new members find their pace group.', specialties: ['Group runs', 'Pacing', 'New runners'], certs: ['RRCA Run Club Leader or Coach', 'Standard First Aid & CPR'], years: 4, sample: true },
];

const CLUBS = [
  { id: 'dawnpatrol', name: 'Dawn Patrol Runners', activity: 'run', privacy: 'public', members: 214, pace: '5:00–5:45/km', blurb: 'Early, social, all levels welcome.' },
  { id: 'spokes', name: 'Sunday Spokes', activity: 'ride', privacy: 'public', members: 132, pace: '22–26 km/h', blurb: 'No-drop rides around the peninsula, ending somewhere tasty.' },
  { id: 'trailmix', name: 'Trail Mix Collective', activity: 'run', privacy: 'public', members: 88, pace: '6:00–7:00/km', blurb: 'Beginner-friendly runs and walks through campus and the forest.' },
  { id: 'climbers', name: 'Spanish Banks Hill Club', activity: 'run', privacy: 'private', members: 41, pace: '4:30–5:15/km', blurb: 'Cliff repeats and stair sessions for people who like to suffer.' },
];

const sunday = ((7 - new Date().getDay()) % 7) || 7;
const EVENTS = [
  { id: 'e1', recurring: 'weekly', title: 'Sunday Seaside 8K', activity: 'run', trail: 'seaside', distance: 8, start: day(sunday, 8), pace: '5:30–6:15/km', level: 'All levels', club: 'dawnpatrol', end: 'tidewater', sponsored: true, spots: 30, going: 22, interests: ['coffee', 'social'] },
  { id: 'e2', recurring: 'monthly', title: 'Marine Drive Bakery Ride', activity: 'ride', trail: 'marinedrive', distance: 10, start: day(2, 9, 30), pace: '18–22 km/h', level: 'Beginner', club: 'spokes', end: 'doughgirls', sponsored: false, spots: 20, going: 11, interests: ['food', 'easy'] },
  { id: 'e3', title: 'Spanish Banks Hill Repeats', activity: 'run', trail: 'spanishclimb', distance: 3.5, start: day(1, 18, 30), pace: '4:45–5:15/km', level: 'Advanced', club: 'climbers', end: 'rosegarden', sponsored: true, spots: 15, going: 9, interests: ['training'] },
  { id: 'e4', recurring: 'weekly', title: 'Kits Sunset Social Run', activity: 'run', trail: 'kits', distance: 4, start: day(3, 17, 45), pace: '6:15–7:00/km', level: 'Beginner', club: 'trailmix', end: 'jericho', sponsored: false, spots: 25, going: 14, interests: ['beach', 'social'] },
  { id: 'e5', recurring: 'weekly', title: 'Kits Taproom Run', activity: 'run', trail: 'seaside', distance: 3, start: day(5, 17), pace: '5:45–6:30/km', level: 'Intermediate', club: 'dawnpatrol', end: 'shipwright', sponsored: true, price: 12, description: 'Entry includes a drink at the finish.', spots: 24, going: 19, interests: ['social', 'brewery'] },
  { id: 'e6', recurring: 'monthly', title: 'Campus Museums & Coffee Run', activity: 'run', trail: 'ubccampus', distance: 4.5, start: day(6, 8, 30), pace: '6:00–6:45/km', level: 'All levels', club: 'trailmix', end: 'jjbeanubc', sponsored: false, spots: 18, going: 7, interests: ['food', 'culture'] },
  { id: 'e7', recurring: 'weekly', title: 'Pacific Spirit Forest Run', activity: 'run', trail: 'pacificspirit', distance: 9, start: day(4, 7), pace: '6:00–7:00/km', level: 'Intermediate', club: 'trailmix', sponsored: false, spots: 25, going: 12, interests: ['forest', 'trail'] },
  { id: 'e8', recurring: 'weekly', title: 'Wesbrook Ice Cream Loop', activity: 'run', trail: 'botanical', distance: 4.5, start: day(6, 15), pace: '6:30–7:30/km', level: 'Beginner', club: 'trailmix', end: 'scoop', sponsored: true, spots: 20, going: 8, interests: ['gardens', 'social'] },
  // Sample paid events: classes by (sample) verified coaches.
  { id: 'c-v1', recurring: 'weekly', kind: 'instructional', title: 'Campus Intervals Clinic', activity: 'run', trail: 'ubccampus', distance: 4.5, start: day(4, 18), pace: 'Any pace', level: 'Intermediate', host: 'Coach Maya L.', coachId: 'maya', hostVerified: true, end: 'kinton', spots: 12, going: 7, price: 25, description: 'Drills, 6 × 400 m on Main Mall and a cool-down, with form feedback from a certified coach.' },
  { id: 'c-v2', recurring: 'weekly', kind: 'instructional', title: 'Hill Technique for Beginners', activity: 'run', trail: 'spanishclimb', distance: 3.5, start: day(6, 9), pace: '6:30–7:30/km', level: 'Beginner', host: 'Coach Dev P.', coachId: 'dev', hostVerified: true, end: 'rosegarden', spots: 10, going: 4, price: 18, description: 'How to climb and descend efficiently, from Spanish Banks up to the Rose Garden.' },
  { id: 'c-v3', recurring: 'monthly', kind: 'instructional', title: 'Group Ride Skills: Pacelines', activity: 'ride', trail: 'marinedrive', distance: 10, start: day(7, 8), pace: '20–24 km/h', level: 'Intermediate', host: 'Coach Elena R.', coachId: 'elena', hostVerified: true, end: 'doughgirls', spots: 8, going: 5, price: 30, description: 'Safe paceline riding, signals and rotations around the peninsula.' },
  { id: 'c-v4', recurring: 'weekly', kind: 'instructional', title: 'Seaside Strength Circuit', activity: 'run', trail: 'seaside', distance: 4, start: day(2, 7), pace: 'Any pace', level: 'All levels', host: 'Priya S.', coachId: 'priya', hostVerified: true, end: 'tidewater', spots: 12, going: 6, price: 22, description: 'An easy run broken up by bodyweight strength stations, led by a certified personal trainer.' },
  { id: 'c-v5', recurring: 'weekly', kind: 'instructional', title: 'Dawn Patrol Pace Groups', activity: 'run', trail: 'kits', distance: 4, start: day(3, 6, 30), pace: '5:00–6:30/km', level: 'All levels', host: 'Coach Jonah K.', coachId: 'jonah', hostVerified: true, club: 'dawnpatrol', end: 'jericho', spots: 20, going: 11, price: 10, description: 'A coached club run in three pace groups, with drills before and a debrief after.' },
];

// Sample members for pace matching
const MEMBERS = [
  ['Aiko', 5.6], ['Ben', 5.9], ['Chloé', 6.1], ['Dev', 5.4], ['Elena', 6.4], ['Farid', 5.8],
  ['Grace', 6.0], ['Hiro', 5.2], ['Isla', 6.6], ['Jonah', 5.7], ['Kemi', 6.2], ['Luca', 5.5],
].map(([name, pace]) => ({ name, pace }));

export default {
  id: 'vancouver',
  name: 'Vancouver',
  region: 'UBC to the Burrard Bridge',
  host: 'route-van', // route-van.vercel.app opens here
  center: [49.2665, -123.205],
  zoom: 13,
  currency: '$',
  scenery: ['waterfront', 'beach', 'forest', 'gardens', 'culture', 'campus', 'park', 'urban', 'hills', 'mountain views'],
  destTypes: ['cafe', 'icecream', 'bakery', 'restaurant', 'bar', 'gallery', 'park', 'viewpoint', 'landmark', 'activity'],
  join: {},
  trails: TRAILS,
  businesses: [...VANCOUVER_PLACES, ...SAMPLES],
  clubs: CLUBS,
  coaches: COACHES,
  events: EVENTS,
  members: MEMBERS,
};
