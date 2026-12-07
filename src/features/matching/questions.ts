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

export const INTERESTS = [
  'Music',
  'Sport',
  'Beach',
  'Diving',
  'Hiking',
  'Gaming',
  'Travel',
  'Food',
  'Films',
  'Reading',
] as const;
