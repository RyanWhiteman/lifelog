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
export const FOOD_FACTS = {
  // ---- researched 2026-12-20 (matched against the calories, protein and weight you entered) ----
  // Quaker Lightly Salted rice cake, 1 cake (9 g): 35 kcal, <1 g protein. Brand assumed (most common 9 g / 35 kcal cake).
  'rice cake': {
    per: 9, matchedAs: 'Quaker Rice Cakes, Lightly Salted (1 cake, 9 g)', source: 'Quaker label (HEB, Lowes Foods)',
    n: { carbs: 7, fat: 0, satFat: 0, transFat: 0, cholesterol: 0, fiber: 0, sugar: 0, addedSugar: 0, sodium: 15, potassium: 26 },
  },
  // Good Culture 2% Low Fat Classic cottage cheese, 1/2 cup (110 g): 90 kcal, 14 g protein — exact match.
  'good culture 2% cottage cheese': {
    per: 110, matchedAs: 'Good Culture Simply 2% Lowfat Classic Cottage Cheese (1/2 cup, 110 g)', source: 'goodculture.com label',
    n: { fat: 2, satFat: 1.5, transFat: 0, cholesterol: 10, sodium: 380, carbs: 4, fiber: 0, sugar: 4, addedSugar: 0, vitaminD: 0, calcium: 110, iron: 0, potassium: 130 },
  },
  // Hillshire Farm Ultra Thin Oven Roasted Turkey Breast, 2 oz (56 g): 60 kcal, 10 g protein — exact match.
  'hillshire farm turkey breast': {
    per: 56, matchedAs: 'Hillshire Farm Ultra Thin Oven Roasted Turkey Breast (2 oz, 56 g)', source: 'Hillshire Farm label (fatsecret, eatthismuch copies)',
    n: { fat: 1.5, satFat: 0, transFat: 0, cholesterol: 25, sodium: 490, carbs: 2, fiber: 0, sugar: 1, addedSugar: 1, calcium: 0, vitaminD: 0 },
  },
  // fairlife Core Power Elite 42g shake, 1 bottle (14 fl oz): 230 kcal, 42 g protein — exact match. Vanilla label used.
  'fairlife extreme': {
    perServing: true, matchedAs: 'fairlife Core Power Elite 42g protein shake, vanilla (1 bottle, 414 ml)', source: 'fairlife.com and retailer labels',
    n: { fat: 3.5, satFat: 2, transFat: 0, cholesterol: 15, sodium: 250, carbs: 8, fiber: 0, sugar: 8, addedSugar: 0, vitaminD: 10, calcium: 900, potassium: 520, vitaminA: 240 },
  },
  // Large egg (50 g), USDA "Egg, whole, raw, fresh": 72-74 kcal, 6.3 g protein (you entered 75 / 6). Values per 100 g.
  'whole egg': {
    per: 100, servingGrams: 50, matchedAs: 'Egg, whole, raw, 1 large (50 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { fat: 9.51, satFat: 3.13, monoFat: 3.66, polyFat: 1.91, cholesterol: 372, carbs: 0.72, sugar: 0.37, fiber: 0, sodium: 142, potassium: 138, calcium: 56, iron: 1.75, magnesium: 12, phosphorus: 198, zinc: 1.29, selenium: 31.7, vitaminA: 160, vitaminD: 0.9, vitaminE: 0.96, vitaminK: 0.3, thiamin: 0.04, riboflavin: 0.46, niacin: 0.08, vitaminB6: 0.17, folate: 47, vitaminB12: 0.89 },
  },
  // White of 1 large egg (33 g), USDA "Egg, white, raw, fresh": 17 kcal, 3.6 g protein — exact match. Values per 100 g.
  'egg white': {
    per: 100, servingGrams: 33, matchedAs: 'Egg white, raw, from 1 large egg (33 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { fat: 0.17, satFat: 0, cholesterol: 0, carbs: 0.73, sugar: 0.71, fiber: 0, sodium: 166, potassium: 163, calcium: 7, iron: 0.09, magnesium: 11, phosphorus: 15, zinc: 0.03, selenium: 20, vitaminA: 0, vitaminD: 0, riboflavin: 0.42, niacin: 0.09, folate: 4, vitaminB12: 0.09 },
  },
  // Light tuna canned in water, drained, per 100 g, USDA: 116 kcal, 25.5 g protein (you entered 116 / 25.8).
  // Sodium left out: it depends on the brand (about 50 mg without added salt, a few hundred mg with).
  'tuna (canned)': {
    per: 100, matchedAs: 'Tuna, light, canned in water, drained (100 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { fat: 0.82, satFat: 0.23, monoFat: 0.16, polyFat: 0.34, cholesterol: 30, carbs: 0, fiber: 0, sugar: 0, potassium: 237, calcium: 11, iron: 1.53, magnesium: 27, phosphorus: 163, zinc: 0.77, selenium: 80.4, vitaminA: 17, vitaminE: 0.33, thiamin: 0.03, riboflavin: 0.07, niacin: 13.28, vitaminB6: 0.33, folate: 4, vitaminB12: 2.99 },
  },
  // ---- researched 2026-12-21 ----
  // Quest Cinnabon Tortilla Style Protein Chips, 1 bag (32 g): 150 kcal, 18 g protein — exact match. Sodium not published yet.
  'quest chips (cinnabon)': {
    perServing: true, servingGrams: 32, matchedAs: 'Quest Cinnabon Tortilla Style Protein Chips (1 bag, 1.1 oz)', source: 'Quest launch release; Stack3d; Amazon listing',
    // Estimated (not on any published label yet), from the other Quest tortilla chips (280–350 mg sodium,
    // ~150 mg calcium) adjusted down for a sweet seasoning: sodium, satFat, cholesterol, calcium, potassium, addedSugar.
    estimated: ['sodium', 'satFat', 'cholesterol', 'calcium', 'potassium', 'addedSugar'],
    n: { fat: 5, carbs: 7, fiber: 1, sugar: 3, addedSugar: 2, sodium: 220, satFat: 1, cholesterol: 5, calcium: 150, potassium: 40 },
  },
  // Built Puff Caramel Apple, 1 bar: 150 kcal, 16 g protein — exact match.
  'built puff (caramel apple)': {
    perServing: true, matchedAs: 'Built Puff Caramel Apple protein bar (1 bar)', source: 'Vitamin Shoppe label listing',
    n: { fat: 2.5, satFat: 2, transFat: 0, cholesterol: 0, sodium: 100, carbs: 14, fiber: 0, sugar: 8, addedSugar: 6, vitaminD: 0, calcium: 60, iron: 0.5, potassium: 40 },
  },
  // Enjoy Premium Beef Jerky, 1 oz (28 g): 80 kcal, 14 g protein — exact match.
  'enjoy premium beef jerky': {
    per: 28, matchedAs: 'Enjoy Premium Beef Jerky (1 oz, 28 g)', source: 'nutritionvalue.org copy of the Enjoy label',
    n: { fat: 1, satFat: 0.1, cholesterol: 10, sodium: 610, carbs: 4, fiber: 0, sugar: 3, iron: 1.44, vitaminC: 1.2 },
  },
  // Large apple with skin; USDA raw apple per 100 g, scaled to your 110 kcal serving (about 212 g).
  'apple (large)': {
    perServing: true, servingGrams: 212, matchedAs: 'Apple, raw, with skin, 1 large (~212 g)', source: 'USDA FoodData Central (SR Legacy)',
    n: { protein: 0.55, fat: 0.36, carbs: 29.3, fiber: 5.1, sugar: 22, vitaminC: 9.8, vitaminK: 4.7, potassium: 227, calcium: 13, magnesium: 11, iron: 0.25, vitaminA: 6, folate: 6, sodium: 2 },
  },
  // 180 kcal / 4 g protein matches the White Creme tree pack (1.2 oz, 34 g); the milk chocolate one is 170 kcal.
  "reece's trees": {
    perServing: true, servingGrams: 34, matchedAs: "Reese's White Creme Peanut Butter Trees (1.2 oz pack, 34 g)", source: 'HEB / Hannaford / Giant label',
    n: { fat: 11, satFat: 3.5, transFat: 0, cholesterol: 0, sodium: 130, carbs: 18, fiber: 1, sugar: 15, addedSugar: 14, vitaminD: 0, calcium: 52, iron: 0.72, potassium: 94 },
  },
  // Oikos Pro Mixed Berry, 5.3 oz (150 g): 130 kcal, 20 g protein — exact match. %DV converted to amounts.
  'oikos pro (mixed berry)': {
    perServing: true, servingGrams: 150, matchedAs: 'Oikos Pro Mixed Berry cup (5.3 oz, 150 g)', source: 'Target, Stop & Shop, Lowes Foods, HEB labels',
    // carbs estimated from the calories left after protein and fat: 130 - 20×4 - 3×9 ≈ 23 kcal ≈ 6 g.
    estimated: ['carbs'],
    n: { carbs: 6, fat: 3, satFat: 2.5, transFat: 0, cholesterol: 25, sodium: 45, fiber: 0, sugar: 3, addedSugar: 0, vitaminD: 2, calcium: 195, iron: 0, potassium: 188, riboflavin: 0.26, vitaminB6: 0.34, vitaminB12: 1.2 },
  },
  // Ghost Protein Cereal x Lucky Charms, 1 1/4 cup (41 g): 170 kcal, 17 g protein — exact match.
  'ghost lucky charms': {
    per: 41, matchedAs: 'Ghost Protein Cereal x Lucky Charms (1 1/4 cup, 41 g, dry)', source: 'Target / Kroger labels; Open Food Facts',
    n: { fat: 5, satFat: 3, transFat: 0, polyFat: 0.5, monoFat: 1.5, cholesterol: 10, sodium: 230, carbs: 15, fiber: 0, sugar: 10, addedSugar: 10, calcium: 130, iron: 0.9 },
  },
  // USDA raw fruit, per 100 g (your calories match within a few percent).
  blueberry: {
    per: 100, matchedAs: 'Blueberries, raw', source: 'USDA FoodData Central (SR Legacy)',
    n: { protein: 0.74, fat: 0.33, carbs: 14.5, fiber: 2.4, sugar: 10, sodium: 1, potassium: 77, calcium: 6, iron: 0.28, magnesium: 6, vitaminC: 9.7, vitaminE: 0.57, vitaminK: 19.3, folate: 6, vitaminA: 3 },
  },
  blackberry: {
    per: 100, matchedAs: 'Blackberries, raw', source: 'USDA FoodData Central (SR Legacy)',
    n: { protein: 1.39, fat: 0.49, carbs: 9.6, fiber: 5.3, sugar: 4.9, sodium: 1, potassium: 162, calcium: 29, iron: 0.62, magnesium: 20, vitaminC: 21, vitaminE: 1.17, vitaminK: 19.8, folate: 25, vitaminA: 11 },
  },
  // Sweet cherries are 63 kcal per 100 g in USDA (you entered 58); closest match.
  cherries: {
    per: 100, matchedAs: 'Cherries, sweet, raw, pitted', source: 'USDA FoodData Central (SR Legacy)',
    n: { protein: 1.06, fat: 0.2, carbs: 16, fiber: 2.1, sugar: 12.8, sodium: 0, potassium: 222, calcium: 13, iron: 0.36, magnesium: 11, vitaminC: 7, vitaminK: 2.1, folate: 4, vitaminA: 3 },
  },
  raspberry: {
    per: 100, matchedAs: 'Raspberries, raw', source: 'USDA FoodData Central (SR Legacy)',
    n: { protein: 1.2, fat: 0.65, carbs: 11.9, fiber: 6.5, sugar: 4.4, sodium: 1, potassium: 151, calcium: 25, iron: 0.69, magnesium: 22, vitaminC: 26.2, vitaminE: 0.87, vitaminK: 7.8, folate: 21, vitaminA: 2 },
  },
  // Beef tenderloin (filet), lean and fat trimmed to 0", broiled, per 100 g: 218 kcal, 28 g protein (you entered 200 / 29).
  'filet (cooked, plain)': {
    per: 100, matchedAs: 'Beef tenderloin steak, trimmed, broiled', source: 'USDA FoodData Central (SR Legacy) via ReciPal',
    n: { fat: 11, satFat: 4.5, monoFat: 4.5, cholesterol: 86, sodium: 56, carbs: 0, fiber: 0, sugar: 0, calcium: 20, iron: 1.8, potassium: 340, magnesium: 25, phosphorus: 210, zinc: 4.9, selenium: 30, vitaminE: 0.4, vitaminK: 2, thiamin: 0.1, riboflavin: 0.1, niacin: 7.3, vitaminB6: 0.6, folate: 10, vitaminB12: 1.6, vitaminD: 0.2 },
  },
  // See's dark chocolates (owner said See's; which piece is unknown). 2 pieces (34 g) are 160 kcal, so 84 kcal is
  // about 1 piece (~18 g): label values scaled by 84/160. Not on the label, estimated from similar dark chocolate:
  // addedSugar, iron (label says <1 mg), potassium, magnesium; vitaminA assumes the listed 100 is IU.
  'dark chocolate': {
    perServing: true, servingGrams: 18, matchedAs: "See's Candies Dark Chocolates (about 1 piece, ~18 g)", source: "CalorieKing copy of the See's label, scaled to 84 kcal",
    estimated: ['addedSugar', 'iron', 'potassium', 'magnesium', 'vitaminA'],
    n: { protein: 1, fat: 5.3, satFat: 2.4, transFat: 0, cholesterol: 5, sodium: 21, carbs: 10, fiber: 1, sugar: 8.4, addedSugar: 8, calcium: 10, iron: 0.4, potassium: 75, magnesium: 20, vitaminA: 16, vitaminC: 0 },
  },
};

// Same food, typed on the phone with a curly apostrophe.
FOOD_FACTS['reece’s trees'] = FOOD_FACTS["reece's trees"];

export function factsFor(name) {
  return FOOD_FACTS[String(name || '').trim().toLowerCase()] || null;
}
