// Shared account fields: sign-up and the profile page both use these.

export const GENDERS = ['Woman', 'Man', 'Non-binary', 'Prefer to self-describe', 'Prefer not to say'];
export const MIN_AGE = 13;
export const PHONE = /^\+?[0-9 ()-]{7,20}$/;

export const FREQUENCIES = [
  { id: 'starting', label: 'Just starting', hint: 'Less than once a week' },
  { id: '1-2', label: '1–2 times a week' },
  { id: '3-4', label: '3–4 times a week' },
  { id: '5+', label: '5 or more times a week' },
];
export const EXPERIENCE = [
  { id: 'new', label: 'New to it' },
  { id: 'regular', label: 'Regular' },
  { id: 'experienced', label: 'Experienced' },
];
export const GOALS = ['Get fit', 'Meet people', 'Explore new places', 'Train for a race', 'Clear my head', 'Find good food and coffee'];
export const TIMES = ['Early morning', 'Lunchtime', 'Evening', 'Weekends'];
export const DISTANCES = [
  { id: 'easy', label: 'Up to 4 km' },
  { id: 'moderate', label: '4–8 km' },
  { id: 'hard', label: '8 km or more' },
];

