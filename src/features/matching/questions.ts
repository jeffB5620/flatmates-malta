import type { QuestionId } from './types.ts';

export type Question = { id: QuestionId; title: string; left: string; right: string };

export const QUESTIONS: readonly Question[] = [
  { id: 'social', title: 'Social life', left: 'I go out most nights', right: 'I’d rather stay in with a film' },
  { id: 'guests', title: 'Guests', left: 'Friends over often', right: 'Home is quiet' },
  { id: 'partners', title: 'Partners staying over', left: 'Often', right: 'Rarely or never' },
  { id: 'sleep', title: 'Sleep', left: 'Early bird', right: 'Night owl' },
  { id: 'tidy', title: 'Tidiness', left: 'Spotless', right: 'Relaxed about mess' },
  { id: 'noise', title: 'Noise at home', left: 'Music on, loud is fine', right: 'Quiet please' },
  { id: 'wfh', title: 'Work', left: 'From home most days', right: 'Out all day' },
  { id: 'cooking', title: 'Cooking', left: 'Cook and share meals', right: 'Cook for myself' },
  { id: 'sharing', title: 'Sharing', left: 'Share food and costs', right: 'Keep things separate' },
  { id: 'fitness', title: 'Sport and fitness', left: 'Most days', right: 'Not my thing' },
  { id: 'drinking', title: 'Drinks at home', left: 'Normal for me', right: 'Rarely' },
];

/** Interests people can pick, grouped like the passions on dating apps. Stored as plain tags, so a tag's
 * wording must never change once people have picked it (the original ten are kept as they were). */
export const INTEREST_GROUPS = [
  {
    title: 'Food and drink',
    tags: ['Food', 'Cooking', 'Baking', 'Coffee', 'Brunch', 'Wine', 'Craft beer', 'Cocktails', 'Vegetarian', 'Vegan'],
  },
  {
    title: 'Gaming',
    tags: ['Gaming', 'PlayStation', 'Xbox', 'Nintendo', 'PC gaming', 'Mobile games', 'Board games', 'Esports'],
  },
  {
    title: 'Sports',
    tags: [
      'Sport',
      'Football',
      'Gym',
      'Running',
      'Swimming',
      'Diving',
      'Hiking',
      'Cycling',
      'Padel',
      'Tennis',
      'Sailing',
      'Basketball',
    ],
  },
  {
    title: 'Wellness and lifestyle',
    tags: [
      'Yoga',
      'Pilates',
      'Meditation',
      'Healthy eating',
      'Beach',
      'Travel',
      'Reading',
      'Films',
      'Photography',
      'Fashion',
      'Plants',
      'Volunteering',
      'Dog lover',
      'Cat lover',
    ],
  },
  {
    title: 'Listening',
    tags: [
      'Music',
      'Live music',
      'Festivals',
      'Pop',
      'Rock',
      'Hip hop',
      'R&B',
      'Electronic',
      'Techno',
      'Indie',
      'Jazz',
      'Classical',
      'Podcasts',
    ],
  },
] as const;

export const INTERESTS = INTEREST_GROUPS.flatMap((g) => g.tags);

/** Most interests one person can pick. */
export const MAX_INTERESTS = 10;
