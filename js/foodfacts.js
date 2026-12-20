// Researched nutrition facts for saved foods (the same idea as js/muscles.js for exercises).
//
// How it works: a food saved from the quick form only has calories and protein, and is marked
// needsReview = TRUE in the sheet's `food` tab. When the owner pastes that list, research each
// food (USDA FoodData Central or the product label) and add an entry here, keyed by the food's
// name in lower case:
//
//   'chicken breast, grilled': { per: 100, n: { carbs: 0, fat: 3.6, fiber: 0, sodium: 74, vitaminB6: 0.6, niacin: 13.7, ... } },
//   'protein shake': { perServing: true, servingGrams: 330, n: { ... } },   // values for ONE serving
//
// `per` is the number of grams the values are for. For a food the owner saved "per serving" with no
// weight (gramsUnknown = TRUE in the sheet), either give values for one serving (perServing: true)
// or add `servingGrams` (the weight of one serving) next to per-gram values so they can be scaled.
// Keys and units are in NUTRIENTS (js/domain.js). Values typed in by the owner always win over
// values here. Nothing else needs changing: every day that food was logged picks the numbers up.
export const FOOD_FACTS = {};

export function factsFor(name) {
  return FOOD_FACTS[String(name || '').trim().toLowerCase()] || null;
}
