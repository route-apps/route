// Pilot city: Vancouver. Trails follow real public paths (simplified);
// every business is a fictional sample partner for this demo.

export const CITY = { name: 'Vancouver', center: [49.284, -123.125], zoom: 13 };

export const TRAILS = [
  {
    id: 'seawall',
    name: 'Stanley Park Seawall',
    area: 'Coal Harbour · Stanley Park · English Bay',
    scenery: ['waterfront', 'park'],
    gainPerKm: 3,
    surface: 'Paved, separated walking and cycling lanes',
    lit: 'Partly lit — avoid the north side after dark',
    loop: false,
    pts: [
      [49.2885, -123.1205], [49.2905, -123.127], [49.2925, -123.1245], [49.2955, -123.1215],
      [49.2985, -123.119], [49.3008, -123.1168], [49.3022, -123.1205], [49.3038, -123.127],
      [49.305, -123.131], [49.3085, -123.135], [49.3125, -123.1385], [49.3135, -123.1415],
      [49.3118, -123.147], [49.3087, -123.152], [49.305, -123.1548], [49.3025, -123.1556],
      [49.2985, -123.1545], [49.2945, -123.1512], [49.2905, -123.1478], [49.2872, -123.1435],
    ],
    clues: [
      { km: 1.2, text: 'You are passing a cannon that has fired every night at 9 pm since 1898.' },
      { km: 3.5, text: 'Look up: a 1938 suspension bridge is about to cross overhead.' },
      { km: 5.5, text: 'A lone sea stack stands off this shore. Legend says it was a man turned to stone.' },
      { km: 7.5, text: 'The wall under your feet took about 60 years to build, finished in 1980.' },
    ],
  },
  {
    id: 'falsecreek',
    name: 'False Creek Loop',
    area: 'English Bay · Yaletown · Olympic Village · Granville Island',
    scenery: ['waterfront', 'urban'],
    gainPerKm: 4,
    surface: 'Paved seawall, short shared sections near Granville Island',
    lit: 'Well lit',
    loop: true,
    pts: [
      [49.2872, -123.1435], [49.2835, -123.1405], [49.2798, -123.1375], [49.2768, -123.1335],
      [49.2742, -123.127], [49.2722, -123.1205], [49.2725, -123.115], [49.2735, -123.108],
      [49.2733, -123.1035], [49.2712, -123.1045], [49.2702, -123.1085], [49.2692, -123.1145],
      [49.2688, -123.12], [49.2695, -123.127], [49.2712, -123.1345], [49.2735, -123.1385],
      [49.2758, -123.1438], [49.2752, -123.149], [49.2745, -123.153],
    ],
    clues: [
      { km: 2.5, text: 'The geodesic dome ahead was built for the world fair, Expo 86.' },
      { km: 4.5, text: 'This shoreline hosted the athletes’ village for the 2010 Winter Games.' },
      { km: 6.5, text: 'Factories once filled the island ahead; its public market opened in 1979.' },
    ],
  },
  {
    id: 'kits',
    name: 'Kits to Spanish Banks',
    area: 'Kitsilano · Jericho · Locarno · Spanish Banks',
    scenery: ['beach', 'waterfront', 'park'],
    gainPerKm: 6,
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
    id: 'littlemountain',
    name: 'Little Mountain Climb',
    area: 'Mount Pleasant · Cambie · Queen Elizabeth Park',
    scenery: ['urban', 'park', 'hills'],
    gainPerKm: 18,
    surface: 'Sidewalks and bike routes, steep park paths at the top',
    lit: 'Well lit on streets, dim in the park',
    loop: true,
    pts: [
      [49.2733, -123.1035], [49.268, -123.1008], [49.2632, -123.1005], [49.2585, -123.1008],
      [49.2535, -123.1012], [49.2485, -123.1065], [49.2445, -123.1105], [49.2418, -123.1125],
      [49.2445, -123.115], [49.2495, -123.1152], [49.2545, -123.1152], [49.2595, -123.115],
      [49.2632, -123.1148], [49.2672, -123.1148], [49.2702, -123.1085],
    ],
    clues: [
      { km: 1.5, text: 'You are on one of the city’s oldest shopping streets, laid out in the 1880s.' },
      { km: 4.0, text: 'Almost there: the highest point in the city, about 150 m up.' },
      { km: 6.0, text: 'The summit park was a rock quarry before it became a garden.' },
    ],
  },
  {
    id: 'spirit',
    name: 'North Shore Spirit Trail',
    area: 'Mosquito Creek · Lonsdale Quay · Moodyville · Lynn Creek',
    scenery: ['waterfront', 'urban', 'mountain views'],
    gainPerKm: 9,
    surface: 'Paved greenway with a few street crossings',
    lit: 'Mostly lit',
    loop: false,
    pts: [
      [49.3155, -123.1015], [49.3135, -123.0935], [49.3112, -123.0872], [49.3098, -123.0832], [49.3105, -123.079], [49.3115, -123.0745], [49.312, -123.069],
      [49.3115, -123.063], [49.3105, -123.0575], [49.3098, -123.052], [49.3085, -123.046],
      [49.308, -123.0405], [49.3075, -123.035], [49.309, -123.028], [49.3115, -123.022], [49.3145, -123.0175],
    ],
    clues: [
      { km: 0.5, text: 'The market behind you opened in 1986, the same year as the world fair.' },
      { km: 2.0, text: 'Turn around: the downtown skyline sits right across the harbour.' },
      { km: 3.0, text: 'This neighbourhood is named after a sawmill that was here before the city was.' },
    ],
  },
];

// Fictional partner businesses. tier: 'organic' | 'route' (sponsored stop) | 'destination' (sponsored destination)
export const BUSINESSES = [
  { id: 'tidewater', name: 'Tidewater Coffee Co.', type: 'cafe', pos: [49.2878, -123.1428], rating: 4.7, open: 6, close: 18, bike: true, capacity: 20, washroom: true, water: true, tier: 'destination', offer: 'Free drip coffee after a completed route', perk: 'Reserved long table for groups on Saturdays' },
  { id: 'harbourcrust', name: 'Harbour Crust Bakery', type: 'bakery', pos: [49.2898, -123.1258], rating: 4.6, open: 7, close: 17, bike: true, capacity: 8, washroom: false, water: true, tier: 'route', offer: '20% off any pastry', perk: 'Free water refill station' },
  { id: 'prospect', name: 'Lookout Kiosk', type: 'cafe', pos: [49.3128, -123.1412], rating: 4.2, open: 9, close: 16, bike: true, capacity: 6, washroom: true, water: true, tier: 'organic', offer: null, perk: 'Washrooms and a view of the bridge' },
  { id: 'saltline', name: 'Saltline Kitchen', type: 'restaurant', pos: [49.2752, -123.1525], rating: 4.5, open: 8, close: 22, bike: true, capacity: 30, washroom: true, water: true, tier: 'destination', offer: 'Runner’s breakfast for $12', perk: 'Bike corral for 25' },
  { id: 'creekside', name: 'Creekside Market Hall', type: 'market', pos: [49.2713, -123.129], rating: 4.6, open: 9, close: 19, bike: true, capacity: 50, washroom: true, water: true, tier: 'organic', offer: null, perk: 'Indoor market, lots of choice' },
  { id: 'domeroast', name: 'Dome Roasters', type: 'cafe', pos: [49.2718, -123.1048], rating: 4.8, open: 6, close: 17, bike: true, capacity: 15, washroom: true, water: true, tier: 'route', offer: 'Free cold brew top-up', perk: 'Water refill + bike pump' },
  { id: 'villagebrew', name: 'Village Brewhouse', type: 'brewery', pos: [49.2695, -123.1115], rating: 4.4, open: 11, close: 23, bike: true, capacity: 40, washroom: true, water: true, tier: 'destination', offer: 'Second pint on us for groups of 4+', perk: 'Group patio booking' },
  { id: 'jerichojuice', name: 'Jericho Juice Shack', type: 'cafe', pos: [49.2722, -123.1945], rating: 4.5, open: 8, close: 18, bike: true, capacity: 10, washroom: false, water: true, tier: 'route', offer: 'Free electrolyte shot', perk: 'Free samples on Sunday mornings' },
  { id: 'banksbistro', name: 'Banks Beach Bistro', type: 'restaurant', pos: [49.2765, -123.2185], rating: 4.1, open: 10, close: 20, bike: false, capacity: 12, washroom: true, water: false, tier: 'destination', offer: '15% off lunch', perk: 'Beachfront seating' },
  { id: 'mainstreetloaf', name: 'Main Street Loaf', type: 'bakery', pos: [49.2615, -123.1012], rating: 4.7, open: 7, close: 16, bike: true, capacity: 10, washroom: true, water: true, tier: 'organic', offer: null, perk: 'Sourdough worth the detour' },
  { id: 'summitcafe', name: 'Summit Garden Café', type: 'cafe', pos: [49.2422, -123.1118], rating: 4.6, open: 8, close: 17, bike: true, capacity: 25, washroom: true, water: true, tier: 'destination', offer: 'Free coffee with a completed climb', perk: 'Best view in the city' },
  { id: 'cambiecantina', name: 'Cambie Cantina', type: 'restaurant', pos: [49.2632, -123.1152], rating: 4.3, open: 11, close: 22, bike: true, capacity: 35, washroom: true, water: true, tier: 'route', offer: 'Free chips & salsa for groups', perk: 'Big tables' },
  { id: 'quaymarket', name: 'Quayside Market Stalls', type: 'market', pos: [49.3095, -123.0835], rating: 4.5, open: 9, close: 19, bike: true, capacity: 60, washroom: true, water: true, tier: 'organic', offer: null, perk: 'Ferry back downtown' },
  { id: 'shipwright', name: 'Shipwright Ales', type: 'brewery', pos: [49.3112, -123.0748], rating: 4.6, open: 12, close: 23, bike: true, capacity: 45, washroom: true, water: true, tier: 'destination', offer: 'Free tasting flight for groups', perk: 'Secure bike racks' },
  { id: 'moodycoffee', name: 'Mill & Moody Coffee', type: 'cafe', pos: [49.3088, -123.0458], rating: 4.4, open: 7, close: 17, bike: true, capacity: 12, washroom: true, water: true, tier: 'route', offer: '$1 off any drink', perk: 'Water refill' },
];

export const DEST_TYPES = [
  { id: 'cafe', label: 'Café' },
  { id: 'bakery', label: 'Bakery' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'brewery', label: 'Brewery' },
  { id: 'market', label: 'Market' },
  { id: 'any', label: 'Anywhere good' },
];

export const SCENERY = ['waterfront', 'park', 'beach', 'urban', 'hills', 'mountain views'];

const day = (offset, h, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

export const CLUBS = [
  { id: 'dawnpatrol', name: 'Dawn Patrol Runners', activity: 'run', privacy: 'public', members: 214, pace: '5:00–5:45/km', blurb: 'Early, social, all levels welcome.' },
  { id: 'spokes', name: 'Sunday Spokes', activity: 'ride', privacy: 'public', members: 132, pace: '22–26 km/h', blurb: 'No-drop rides ending somewhere tasty.' },
  { id: 'trailmix', name: 'Trail Mix Collective', activity: 'run', privacy: 'public', members: 88, pace: '6:00–7:00/km', blurb: 'Beginner-friendly runs and walks.' },
  { id: 'climbers', name: 'Little Mountain Hill Club', activity: 'run', privacy: 'private', members: 41, pace: '4:30–5:15/km', blurb: 'Hill repeats for people who like to suffer.' },
];

export const EVENTS = [
  { id: 'e1', title: 'Sunday Seawall 12K', activity: 'run', trail: 'seawall', distance: 12, start: day(((7 - new Date().getDay()) % 7) || 7, 8), pace: '5:30–6:15/km', level: 'All levels', club: 'dawnpatrol', end: 'tidewater', sponsored: true, spots: 30, going: 22, interests: ['coffee', 'social'] },
  { id: 'e2', title: 'False Creek Brunch Ride', activity: 'ride', trail: 'falsecreek', distance: 8, start: day(2, 9, 30), pace: '18–22 km/h', level: 'Beginner', club: 'spokes', end: 'creekside', sponsored: false, spots: 20, going: 11, interests: ['food', 'easy'] },
  { id: 'e3', title: 'Little Mountain Hill Repeats', activity: 'run', trail: 'littlemountain', distance: 7, start: day(1, 18, 30), pace: '4:45–5:15/km', level: 'Advanced', club: 'climbers', end: 'cambiecantina', sponsored: true, spots: 15, going: 9, interests: ['training'] },
  { id: 'e4', title: 'Kits Sunset Social Run', activity: 'run', trail: 'kits', distance: 5, start: day(3, 17, 45), pace: '6:15–7:00/km', level: 'Beginner', club: 'trailmix', end: 'saltline', sponsored: true, spots: 25, going: 14, interests: ['beach', 'social'] },
  { id: 'e5', title: 'North Shore Brewery Run', activity: 'run', trail: 'spirit', distance: 5, start: day(5, 14), pace: '5:45–6:30/km', level: 'Intermediate', club: 'dawnpatrol', end: 'shipwright', sponsored: true, spots: 24, going: 19, interests: ['social', 'brewery'] },
  { id: 'e6', title: 'Mount Pleasant Bakery Crawl', activity: 'run', trail: 'littlemountain', distance: 6, start: day(6, 8, 30), pace: '6:00–6:45/km', level: 'All levels', club: 'trailmix', end: 'mainstreetloaf', sponsored: false, spots: 18, going: 7, interests: ['food', 'social'] },
];

// Sample members for pace matching
export const MEMBERS = [
  ['Aiko', 5.6], ['Ben', 5.9], ['Chloé', 6.1], ['Dev', 5.4], ['Elena', 6.4], ['Farid', 5.8],
  ['Grace', 6.0], ['Hiro', 5.2], ['Isla', 6.6], ['Jonah', 5.7], ['Kemi', 6.2], ['Luca', 5.5],
].map(([name, pace]) => ({ name, pace }));

// Long ride: the three seawall trails joined end to end (~23 km).
const byId = (id) => TRAILS.find((t) => t.id === id);
TRAILS.push({
  id: 'grandtour',
  name: 'Seawall Grand Tour',
  area: 'Coal Harbour · Stanley Park · False Creek · Kitsilano · Spanish Banks',
  scenery: ['waterfront', 'park', 'beach', 'urban'],
  gainPerKm: 4,
  surface: 'Paved seawall the whole way, gravel past Jericho',
  lit: 'Mostly lit; dark on the north side of the park and past Jericho',
  loop: false,
  pts: [...byId('seawall').pts, ...byId('falsecreek').pts.slice(1), ...byId('kits').pts.slice(1)],
  clues: [
    { km: 1.2, text: 'You are passing a cannon that has fired every night at 9 pm since 1898.' },
    { km: 5.5, text: 'A lone sea stack stands off this shore. Legend says it was a man turned to stone.' },
    { km: 12, text: 'The geodesic dome across the water was built for Expo 86.' },
    { km: 16, text: 'Factories once filled the island ahead; its public market opened in 1979.' },
    { km: 21, text: 'This beach was a seaplane base for decades before it became a park.' },
  ],
});
