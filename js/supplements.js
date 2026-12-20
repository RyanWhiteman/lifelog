// What the owner takes when he ticks a habit marked `supplements: true` (the "Vitamins" habit).
// Ticking that habit adds these nutrients to the day's nutrition totals and stats, exactly as if
// they were a food. Claude fills this in from the owner's list (label values per daily dose).
//
// Stacks change over time, so each stack has a `from` date (YYYY-MM-DD, inclusive). A day uses the
// latest stack whose `from` is on or before it; `from: null` covers every day before the first dated
// stack. Never edit an old stack when the owner changes what he takes: add a new one with today's date,
// so past days keep what he actually took.
//
// Item format: { name, dose: 'e.g. 1 tablet', brand?, source?, n: { <nutrient key>: amount per dose } }
// Nutrient keys and units are the ones in NUTRIENTS (js/domain.js), e.g. vitaminD (mcg), vitaminC (mg),
// magnesium (mg), zinc (mg), vitaminB12 (mcg), folate (mcg DFE), calcium (mg), iron (mg).
export const SUPPLEMENT_STACKS = [
  { from: null, items: [] }, // waiting for the owner's list
];

export function supplementStack(date) {
  let pick = null;
  for (const s of SUPPLEMENT_STACKS) if (!s.from || s.from <= date) if (!pick || (s.from || '') >= (pick.from || '')) pick = s;
  return pick ? pick.items : [];
}
