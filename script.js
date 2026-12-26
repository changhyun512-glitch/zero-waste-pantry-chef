// Zero-Waste Pantry Chef's page: the pantry, the chef's reference data, the
// deterministic three-day rotation engine and the receipt.
//
// The page's own buttons and the assistant (site-actions.js and site.js) call the same
// methods on App.page, so both follow one set of rules. Operations check their whole
// input first, refuse by returning {ok: false, reason, field} and change nothing then.
// Focus moves stay in the page's own handlers, so the assistant never moves focus.

/**
 * The kitchen engine and page state.
 *
 * One instance, App.page, exists per page. Pantry quantities use each ingredient's own
 * unit (head, ea, pack, bunch, bowl, piece, can, slice, cup, tbsp, tsp, clove, g,
 * sheet). All prices are chef reference values in Korean won, never live store prices.
 */
export class App {
  /**
   * The 28 ingredients a home pantry holds. `unitPriceKrw` is the reference price of one
   * unit and `shelfDays` the chef's reference shelf life after the ingredient enters the
   * pantry. `step` is the amount one tap of + adds (always a step of 0.25).
   */
  static INGREDIENTS = [
    { id: "cabbage", name: "Cabbage", unit: "head", step: 0.5, packLabel: "1 head (about 800 g)", unitPriceKrw: 4000, shelfDays: 10 },
    { id: "egg", name: "Egg", unit: "ea", step: 1, packLabel: "10-pack (about ₩3,500)", unitPriceKrw: 350, shelfDays: 21 },
    { id: "tofu", name: "Tofu", unit: "pack", step: 1, packLabel: "300 g pack", unitPriceKrw: 1200, shelfDays: 5 },
    { id: "green_onion", name: "Green onion", unit: "bunch", step: 1, packLabel: "1 bunch", unitPriceKrw: 1500, shelfDays: 10 },
    { id: "onion", name: "Onion", unit: "ea", step: 1, packLabel: "1 each", unitPriceKrw: 500, shelfDays: 20 },
    { id: "carrot", name: "Carrot", unit: "ea", step: 1, packLabel: "1 each", unitPriceKrw: 500, shelfDays: 14 },
    { id: "potato", name: "Potato", unit: "ea", step: 1, packLabel: "1 each", unitPriceKrw: 400, shelfDays: 20 },
    { id: "zucchini", name: "Zucchini", unit: "ea", step: 1, packLabel: "1 each", unitPriceKrw: 800, shelfDays: 7 },
    { id: "mushroom", name: "Mushroom", unit: "pack", step: 1, packLabel: "100 g pack", unitPriceKrw: 1200, shelfDays: 5 },
    { id: "kimchi", name: "Kimchi", unit: "pack", step: 1, packLabel: "200 g pack", unitPriceKrw: 2500, shelfDays: 30 },
    { id: "rice", name: "Cooked rice", unit: "bowl", step: 1, packLabel: "1 bowl (about 200 g)", unitPriceKrw: 500, shelfDays: 3 },
    { id: "chicken", name: "Chicken breast", unit: "piece", step: 1, packLabel: "150 g piece", unitPriceKrw: 2000, shelfDays: 2 },
    { id: "pork", name: "Pork belly", unit: "pack", step: 1, packLabel: "150 g pack", unitPriceKrw: 3000, shelfDays: 3 },
    { id: "tuna", name: "Tuna can", unit: "can", step: 1, packLabel: "150 g can", unitPriceKrw: 1500, shelfDays: 365 },
    { id: "cheese", name: "Cheese slice", unit: "slice", step: 1, packLabel: "10-slice pack", unitPriceKrw: 300, shelfDays: 14 },
    { id: "milk", name: "Milk", unit: "cup", step: 1, packLabel: "1 L carton (about 5 cups)", unitPriceKrw: 300, shelfDays: 7 },
    { id: "bread", name: "Bread", unit: "slice", step: 1, packLabel: "Loaf (about 12 slices)", unitPriceKrw: 250, shelfDays: 5 },
    { id: "gochujang", name: "Gochujang", unit: "tbsp", step: 1, packLabel: "500 g tub (about 30 tbsp)", unitPriceKrw: 150, shelfDays: 180 },
    { id: "soy_sauce", name: "Soy sauce", unit: "tbsp", step: 1, packLabel: "500 ml bottle (about 30 tbsp)", unitPriceKrw: 100, shelfDays: 365 },
    { id: "sesame_oil", name: "Sesame oil", unit: "tsp", step: 1, packLabel: "320 ml bottle (about 60 tsp)", unitPriceKrw: 100, shelfDays: 365 },
    { id: "garlic", name: "Garlic", unit: "clove", step: 1, packLabel: "1 bulb (about 10 cloves)", unitPriceKrw: 80, shelfDays: 30 },
    { id: "butter", name: "Butter", unit: "tbsp", step: 1, packLabel: "200 g block (about 14 tbsp)", unitPriceKrw: 150, shelfDays: 30 },
    { id: "cucumber", name: "Cucumber", unit: "ea", step: 1, packLabel: "1 each", unitPriceKrw: 700, shelfDays: 7 },
    { id: "flour", name: "Flour", unit: "g", step: 50, maxQty: 2000, packLabel: "1 kg bag", unitPriceKrw: 3, shelfDays: 180 },
    { id: "beansprouts", name: "Bean sprouts", unit: "pack", step: 1, packLabel: "200 g pack", unitPriceKrw: 800, shelfDays: 3 },
    { id: "spam", name: "Spam", unit: "slice", step: 1, packLabel: "340 g can (about 8 slices)", unitPriceKrw: 600, shelfDays: 365 },
    { id: "seaweed", name: "Seaweed (gim)", unit: "sheet", step: 1, packLabel: "10-sheet pack", unitPriceKrw: 300, shelfDays: 180 },
    { id: "cooking_oil", name: "Cooking oil", unit: "tbsp", step: 1, packLabel: "900 ml bottle (about 60 tbsp)", unitPriceKrw: 80, shelfDays: 365 },
  ];

  /**
   * The 15 chef-written recipes. `needs` is for one serving; a two-serving plan doubles
   * every amount. Salt, pepper and water are assumed on hand and are not listed.
   */
  static RECIPES = [
    {
      id: "cabbage_egg_pancake",
      title: "Cabbage & Egg Pancake",
      minutes: 15,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "cabbage", qty: 0.4 }, { id: "egg", qty: 2 }, { id: "flour", qty: 50 }, { id: "green_onion", qty: 0.5 }],
      steps: [
        "Shred the cabbage finely and slice the green onion.",
        "Mix the flour with a splash of water, then fold in the egg, cabbage and green onion.",
        "Pan-fry in a thin layer over medium heat until both sides are golden, about 6 minutes a side.",
      ],
      tags: ["vegetarian", "pancake", "quick"],
    },
    {
      id: "kimchi_tofu_stew",
      title: "Kimchi & Tofu Stew",
      minutes: 20,
      tools: ["pot"],
      servings: 1,
      needs: [{ id: "kimchi", qty: 0.75 }, { id: "tofu", qty: 0.5 }, { id: "pork", qty: 0.5 }, { id: "onion", qty: 0.5 }],
      steps: [
        "Slice the pork and onion; cut the tofu into cubes.",
        "Cook the pork and kimchi with half an onion until the kimchi softens, about 5 minutes.",
        "Add two cups of water and the tofu; simmer 10 minutes. Top with the rest of the onion.",
      ],
      tags: ["stew", "spicy", "kimchi"],
    },
    {
      id: "egg_fried_rice",
      title: "Egg Fried Rice",
      minutes: 12,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "rice", qty: 1 }, { id: "egg", qty: 1 }, { id: "carrot", qty: 0.5 }, { id: "green_onion", qty: 0.5 }],
      steps: [
        "Dice the carrot and slice the green onion.",
        "Fry the carrot for 2 minutes, push it aside and scramble the egg.",
        "Add the cold rice, break it up and fry until hot; finish with the green onion and a pinch of salt.",
      ],
      tags: ["rice", "quick", "vegetarian"],
    },
    {
      id: "tofu_mushroom_stirfry",
      title: "Tofu & Mushroom Stir-fry",
      minutes: 15,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "tofu", qty: 0.5 }, { id: "mushroom", qty: 0.5 }, { id: "onion", qty: 0.25 }, { id: "soy_sauce", qty: 1 }, { id: "garlic", qty: 1 }],
      steps: [
        "Pat the tofu dry, slice it and pan-fry until golden on both sides.",
        "Add the sliced mushrooms, onion and garlic; cook until the mushrooms release their water.",
        "Season with the soy sauce and toss for one more minute.",
      ],
      tags: ["stir-fry", "quick", "use-tofu"],
    },
    {
      id: "potato_zucchini_jeon",
      title: "Potato & Zucchini Jeon",
      minutes: 20,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "potato", qty: 1 }, { id: "zucchini", qty: 0.5 }, { id: "flour", qty: 40 }, { id: "egg", qty: 1 }],
      steps: [
        "Julienne the potato and zucchini and squeeze out extra moisture.",
        "Toss them with the flour, then bind with the beaten egg.",
        "Pan-fry spoonfuls in a little oil until crisp, about 4 minutes a side.",
      ],
      tags: ["pancake", "vegetarian"],
    },
    {
      id: "kimchi_fried_rice",
      title: "Kimchi Fried Rice",
      minutes: 12,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "rice", qty: 1 }, { id: "kimchi", qty: 0.5 }, { id: "egg", qty: 1 }, { id: "green_onion", qty: 0.25 }, { id: "sesame_oil", qty: 1 }],
      steps: [
        "Chop the kimchi and fry it in sesame oil until it smells sweet, about 3 minutes.",
        "Add the rice and toss until every grain is coated in the kimchi juices.",
        "Make a well, scramble the egg, mix through and top with green onion.",
      ],
      tags: ["rice", "quick", "kimchi"],
    },
    {
      id: "toast_pizza",
      title: "Pantry Toast Pizza",
      minutes: 8,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "bread", qty: 2 }, { id: "cheese", qty: 2 }, { id: "onion", qty: 0.25 }, { id: "cooking_oil", qty: 1 }],
      steps: [
        "Thinly slice the onion.",
        "Top the bread slices with cheese and onion.",
        "Cover the pan and toast over low heat until the cheese melts and the bread is crisp, about 4 minutes.",
      ],
      tags: ["quick", "bread", "vegetarian"],
    },
    {
      id: "tuna_seaweed_rice_balls",
      title: "Tuna & Seaweed Rice Balls",
      minutes: 15,
      tools: ["hands"],
      servings: 1,
      needs: [{ id: "rice", qty: 1 }, { id: "tuna", qty: 1 }, { id: "sesame_oil", qty: 1 }, { id: "seaweed", qty: 1 }, { id: "green_onion", qty: 0.25 }],
      steps: [
        "Drain the tuna and mix it with the rice, sesame oil and chopped green onion.",
        "Crumble the seaweed over the bowl and toss once.",
        "With wet hands, press the mix into small balls; eat right away or chill.",
      ],
      tags: ["rice", "no-cook", "lunchbox"],
    },
    {
      id: "chicken_cabbage_stirfry",
      title: "Chicken & Cabbage Stir-fry",
      minutes: 18,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "chicken", qty: 1 }, { id: "cabbage", qty: 0.3 }, { id: "carrot", qty: 0.5 }, { id: "soy_sauce", qty: 1 }, { id: "garlic", qty: 1 }],
      steps: [
        "Cut the chicken into bite-sized pieces and slice the cabbage and carrot.",
        "Sear the chicken in a hot pan until golden, about 4 minutes.",
        "Add the garlic, cabbage and carrot; stir-fry 3 minutes, then season with soy sauce.",
      ],
      tags: ["stir-fry", "chicken"],
    },
    {
      id: "spam_egg_stew",
      title: "Spam & Egg Stew",
      minutes: 20,
      tools: ["pot"],
      servings: 1,
      needs: [{ id: "spam", qty: 2 }, { id: "egg", qty: 1 }, { id: "kimchi", qty: 0.5 }, { id: "tofu", qty: 0.5 }, { id: "onion", qty: 0.5 }],
      steps: [
        "Slice the spam, onion and tofu.",
        "Boil two cups of water with the kimchi and onion for 5 minutes.",
        "Add the spam and tofu, simmer 5 minutes, then crack in the egg and cover until set.",
      ],
      tags: ["stew", "kimchi", "use-tofu"],
    },
    {
      id: "beansprout_egg_soup",
      title: "Bean Sprout & Egg Soup",
      minutes: 12,
      tools: ["pot"],
      servings: 1,
      needs: [{ id: "beansprouts", qty: 1 }, { id: "egg", qty: 1 }, { id: "green_onion", qty: 0.25 }, { id: "garlic", qty: 1 }, { id: "soy_sauce", qty: 1 }],
      steps: [
        "Boil two and a half cups of water with the garlic and soy sauce.",
        "Add the rinsed bean sprouts and cook, uncovered, for 4 minutes.",
        "Pour in the beaten egg, stir once, and finish with sliced green onion.",
      ],
      tags: ["soup", "quick"],
    },
    {
      id: "tuna_cucumber_rice_bowl",
      title: "Tuna & Cucumber Rice Bowl",
      minutes: 10,
      tools: ["bowl"],
      servings: 1,
      needs: [{ id: "rice", qty: 1 }, { id: "tuna", qty: 1 }, { id: "cucumber", qty: 0.5 }, { id: "sesame_oil", qty: 1 }, { id: "seaweed", qty: 1 }],
      steps: [
        "Slice the cucumber into thin half-moons and crumble the seaweed.",
        "Put the rice in a bowl and top with the drained tuna and cucumber.",
        "Drizzle with sesame oil and finish with the seaweed.",
      ],
      tags: ["rice", "no-cook", "quick"],
    },
    {
      id: "pork_potato_stew",
      title: "Pork & Potato Stew",
      minutes: 25,
      tools: ["pot"],
      servings: 1,
      needs: [{ id: "pork", qty: 1 }, { id: "potato", qty: 2 }, { id: "onion", qty: 0.5 }, { id: "gochujang", qty: 1 }, { id: "garlic", qty: 1 }],
      steps: [
        "Cut the pork and potatoes into chunks and slice the onion.",
        "Stir-fry the pork with garlic and gochujang for 3 minutes.",
        "Add the potatoes, onion and two cups of water; simmer 15 minutes until the potatoes are tender.",
      ],
      tags: ["stew", "spicy"],
    },
    {
      id: "cheesy_egg_toast",
      title: "Cheesy Egg Toast",
      minutes: 10,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "bread", qty: 2 }, { id: "egg", qty: 2 }, { id: "cheese", qty: 1 }, { id: "butter", qty: 1 }],
      steps: [
        "Toast the bread in a buttered pan until golden.",
        "Scramble the eggs softly in the same pan.",
        "Pile the eggs on the toast, top with cheese and cover for a minute to melt.",
      ],
      tags: ["breakfast", "bread", "quick"],
    },
    {
      id: "bread_egg_pudding",
      title: "Bread & Milk Egg Pudding",
      minutes: 20,
      tools: ["pan"],
      servings: 1,
      needs: [{ id: "bread", qty: 2 }, { id: "milk", qty: 1 }, { id: "egg", qty: 2 }, { id: "butter", qty: 1 }],
      steps: [
        "Tear the bread into a bowl and pour over the milk; let it soak for 5 minutes.",
        "Beat in the eggs and a pinch of salt.",
        "Cook in a buttered, covered pan over low heat until set, about 10 minutes.",
      ],
      tags: ["breakfast", "bread", "use-bread"],
    },
  ];

  /**
   * The sample pantry: a half-used fridge with a few items already close to their
   * reference shelf life. `daysAgo` is how long ago each item entered the pantry.
   */
  static SAMPLE = [
    { id: "cabbage", qty: 0.5, daysAgo: 4 },
    { id: "egg", qty: 4, daysAgo: 18 },
    { id: "tofu", qty: 1, daysAgo: 4 },
    { id: "green_onion", qty: 2, daysAgo: 8 },
    { id: "rice", qty: 1, daysAgo: 0 },
    { id: "kimchi", qty: 1, daysAgo: 10 },
    { id: "onion", qty: 1, daysAgo: 0 },
    { id: "carrot", qty: 1, daysAgo: 0 },
    { id: "flour", qty: 150, daysAgo: 0 },
    { id: "sesame_oil", qty: 1, daysAgo: 0 },
  ];

  /**
   * The rules of the rotation engine, shown on the page and returned with every ranking.
   */
  static RULES = {
    weights: { coverage: 0.45, expiring: 0.25, missing: 0.15, time: 0.15 },
    missingCapKrw: 20000,
    takeoutPerServingKrw: 12000,
    days: 3,
    expiringDays: 2,
    maxQty: 30,
    maxQtyNote: "30 units per pantry line; flour is measured in grams and allows up to 2000 g",
    minAddQty: 0.25,
    qtyStep: 0.25,
    maxLines: 30,
    maxMinutes: { min: 15, max: 45 },
    limit: { min: 1, max: 3, default: 3 },
    timeFit: { bestMinutes: 10, spreadMinutes: 35 },
    expiringFirstWeight: { 1: 1, 2: 0.5, 3: 0.25 },
    storageKey: "zwp-pantry-v1",
  };

  /**
   * Facts that live in the page's HTML, by topic and element id. The read action exposes
   * them so the assistant answers from the same words the visitor reads.
   */
  static FACTS = {
    dataBasis: "fact-data",
    limits: "fact-limits",
    assumptions: "fact-assumptions",
    savingsFormula: "fact-formula",
    privacy: "fact-privacy",
  };

  /** The shared page object. Created once at the bottom of this file. */
  static page = null;

  /** A fixed clock for tests, as a date-time string such as "2026-12-27T10:00:00", or null. */
  static fixedNow = null;

  constructor() {
    // Pantry: ingredient id -> {qty, addedOn: "YYYY-MM-DD"} in insertion order.
    this.pantry = new Map();
    // Goes up on every pantry change, so a cook never uses a pantry the visitor did not see.
    this.version = 0;
    // Shopping list from cooked plans: [{id, qty}].
    this.shopping = [];
    this.lastReceipt = null;
    this.receiptDay = null;
    this.receiptCount = 0;
    // The last ranking shown on the page (not saved; it can always be ranked again).
    this.plans = null;
    this.pending = null;
    this.pantryMessage = "";
    this.planMessage = "";
    this.copyMessage = "";

    this.pantryGrid = document.querySelector("#pantry-grid");
    this.pantryList = document.querySelector("#pantry-list");
    this.pantryStatus = document.querySelector("#pantry-status");
    this.emptyPantry = document.querySelector("#empty-pantry");
    this.versionLabel = document.querySelector("#version-label");
    this.servingsSelect = document.querySelector("#servings");
    this.maxMinutesSelect = document.querySelector("#max-minutes");
    this.rankButton = document.querySelector("#rank-plans");
    this.candidateList = document.querySelector("#candidate-list");
    this.planStatus = document.querySelector("#plan-status");
    this.cookConfirm = document.querySelector("#cook-confirm");
    this.cookDetails = document.querySelector("#cook-confirm-details");
    this.cookYes = document.querySelector("#cook-confirm-yes");
    this.cookNo = document.querySelector("#cook-confirm-no");
    this.receiptPanel = document.querySelector("#receipt");
    this.receiptId = document.querySelector("#receipt-id");
    this.receiptBody = document.querySelector("#receipt-body");
    this.planJson = document.querySelector("#plan-json");
    this.copyButton = document.querySelector("#copy-json");
    this.copyStatus = document.querySelector("#copy-status");
    this.shoppingList = document.querySelector("#shopping-list");
    this.emptyShopping = document.querySelector("#empty-shopping");
    this.clearShoppingButton = document.querySelector("#clear-shopping");
    this.sampleButton = document.querySelector("#sample-pantry");
    this.resetButton = document.querySelector("#reset-pantry");
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Return the current time, or the fixed test clock when one is set.
   *
   * :return: The current date and time.
   */
  static now() {
    return App.fixedNow === null ? new Date() : new Date(App.fixedNow);
  }

  /**
   * Today's date worked out from the clock each time, since the page may stay open past
   * midnight.
   *
   * :return: {date: "YYYY-MM-DD", day: "Sunday, Dec 27, 2026"}.
   */
  static today() {
    const now = App.now();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return {
      date: `${now.getFullYear()}-${month}-${day}`,
      day: new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" }).format(now),
    };
  }

  /**
   * Add days to a "YYYY-MM-DD" date using UTC, so daylight saving never shifts a day.
   *
   * :param date: The date as YYYY-MM-DD.
   * :param days: Days to add (negative to go back).
   * :return: The new date as YYYY-MM-DD.
   */
  static addDays(date, days) {
    const [year, month, day] = date.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, month - 1, day + days));
    const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(shifted.getUTCDate()).padStart(2, "0");
    return `${shifted.getUTCFullYear()}-${mm}-${dd}`;
  }

  /**
   * Whole days between two "YYYY-MM-DD" dates, never negative.
   */
  static daysBetween(fromDate, toDate) {
    const [fy, fm, fd] = fromDate.split("-").map(Number);
    const [ty, tm, td] = toDate.split("-").map(Number);
    const diff = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
    return Math.max(0, diff);
  }

  /** Round to two decimals, removing float noise. */
  static round2(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  /** Format a quantity without trailing zeros. */
  static qtyText(value) {
    return String(App.round2(value));
  }

  /** Format Korean won as the page shows it, such as "₩1,475". */
  static won(amount) {
    const rounded = Math.round(amount);
    const sign = rounded < 0 ? "-" : "";
    return `${sign}₩${Math.abs(rounded).toLocaleString("en-US")}`;
  }

  /** Find an ingredient by id, or null. */
  static findIngredient(id) {
    for (const item of App.INGREDIENTS) {
      if (item.id === id) {
        return item;
      }
    }
    return null;
  }

  /** The most one pantry line of this ingredient may hold (30 units; flour 2000 g). */
  static maxQtyOf(item) {
    return typeof item.maxQty === "number" ? item.maxQty : App.RULES.maxQty;
  }

  /** Find a recipe by id, or null. */
  static findRecipe(id) {
    for (const recipe of App.RECIPES) {
      if (recipe.id === id) {
        return recipe;
      }
    }
    return null;
  }

  /** Build a refusal: nothing changed, and the reason says what to fix. */
  static refusal(reason, field) {
    return { ok: false, reason: reason, field: field };
  }

  /** Collapse white space in page text. */
  static plain(text) {
    return String(text).replace(/\s+/g, " ").trim();
  }

  /** Create an element with optional text and class. textContent keeps input as data. */
  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) {
      node.textContent = text;
    }
    if (className) {
      node.className = className;
    }
    return node;
  }

  /** Create a button with an accessible label. */
  static button(text, label, handler, className) {
    const node = App.element("button", text, className);
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.addEventListener("click", handler);
    return node;
  }

  /** True when a quantity is a step of 0.25. */
  static isStep(qty) {
    return typeof qty === "number" && Number.isFinite(qty) && Math.abs(qty * 4 - Math.round(qty * 4)) < 1e-9;
  }

  // ---------------------------------------------------------------------------
  // Clock-based facts
  // ---------------------------------------------------------------------------

  /** Days left before an item added on addedOn reaches its chef reference shelf life. */
  static daysLeft(id, addedOn, todayDate) {
    const item = App.findIngredient(id);
    const elapsed = App.daysBetween(addedOn, todayDate);
    return Math.max(0, item.shelfDays - elapsed);
  }

  // ---------------------------------------------------------------------------
  // State readers
  // ---------------------------------------------------------------------------

  /** List the catalog ids, for the assistant's action schemas. */
  catalogIds() {
    return App.INGREDIENTS.map((item) => item.id);
  }

  /** List the recipe ids. */
  recipeIds() {
    return App.RECIPES.map((recipe) => recipe.id);
  }

  /**
   * The pantry as plain JSON: each line with its quantities and days left, sorted by the
   * soonest to expire first.
   */
  pantryState() {
    const todayDate = App.today().date;
    const lines = [];
    for (const [id, entry] of this.pantry) {
      const item = App.findIngredient(id);
      const left = App.daysLeft(id, entry.addedOn, todayDate);
      lines.push({
        id: id,
        name: item.name,
        qty: App.round2(entry.qty),
        unit: item.unit,
        addedOn: entry.addedOn,
        shelfDays: item.shelfDays,
        daysLeft: left,
        expiring: left <= App.RULES.expiringDays,
      });
    }
    lines.sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name));
    return lines;
  }

  /** The shopping list as plain JSON with reference costs. */
  shoppingState() {
    const lines = [];
    let total = 0;
    for (const entry of this.shopping) {
      const item = App.findIngredient(entry.id);
      const estKrw = Math.round(entry.qty * item.unitPriceKrw);
      total += estKrw;
      lines.push({ id: entry.id, name: item.name, qty: App.round2(entry.qty), unit: item.unit, estKrw: estKrw });
    }
    return { items: lines, totalEstKrw: total };
  }

  /** The catalog as the assistant reads it. */
  static catalogState() {
    return App.INGREDIENTS.map((item) => ({
      id: item.id,
      name: item.name,
      unit: item.unit,
      packLabel: item.packLabel,
      unitPriceKrw: item.unitPriceKrw,
      shelfDays: item.shelfDays,
      addStep: item.step,
      maxQty: App.maxQtyOf(item),
    }));
  }

  /** The recipe index without steps, as the assistant reads it. */
  static recipeIndex() {
    return App.RECIPES.map((recipe) => ({
      id: recipe.id,
      title: recipe.title,
      minutes: recipe.minutes,
      servingsPerRecipe: recipe.servings,
      needs: recipe.needs.map((need) => ({ id: need.id, qty: need.qty })),
      tags: [...recipe.tags],
    }));
  }

  /** Read the page's facts from a document of the page (the page, or the bridge's copy). */
  static factsIn(doc) {
    const facts = {};
    for (const [topic, id] of Object.entries(App.FACTS)) {
      const element = doc.querySelector(`#${id}`);
      facts[topic] = element ? App.plain(element.textContent) : "";
    }
    return facts;
  }

  /** Read the page's facts from the live page. */
  pageFacts() {
    return App.factsIn(document);
  }

  /** The rules the page publishes, for the assistant and for the ranking result. */
  static rulesState() {
    return {
      weights: { ...App.RULES.weights },
      missingCapKrw: App.RULES.missingCapKrw,
      takeoutPerServingKrw: App.RULES.takeoutPerServingKrw,
      days: App.RULES.days,
      expiringDays: App.RULES.expiringDays,
      maxPantryQtyPerLine: App.RULES.maxQty,
      maxQtyNote: App.RULES.maxQtyNote,
      quantityStep: App.RULES.qtyStep,
      timeFit: { ...App.RULES.timeFit },
      expiringFirstWeight: { ...App.RULES.expiringFirstWeight },
      scoreFormula: "0.45*coveragePct/100 + 0.25*expiringFirst + 0.15*(1 - min(missingKrw, 20000)/20000) + 0.15*timeFit",
      coverageFormula: "coveragePct = 100 * average over pantry lines of min(fromPantry, have) / have",
      savingsFormula: "estSavedKrw = 12000 * 3 * servings - missingKrw",
    };
  }

  /**
   * The full page state for the assistant: today, version, pantry, shopping list, last
   * receipt, catalog, recipe index, page facts and rules. Copies, not live objects.
   */
  getState() {
    return {
      today: App.today(),
      version: this.version,
      pantry: this.pantryState(),
      shopping: this.shoppingState(),
      lastReceipt: this.lastReceipt === null ? null : JSON.parse(JSON.stringify(this.lastReceipt)),
      catalog: App.catalogState(),
      recipes: App.recipeIndex(),
      pageFacts: this.pageFacts(),
      rules: App.rulesState(),
    };
  }

  // ---------------------------------------------------------------------------
  // Validation of write input
  // ---------------------------------------------------------------------------

  /**
   * Check a list of {id, qty} lines before anything changes.
   *
   * :param lines: The lines to check.
   * :param minQty: The smallest allowed quantity (0 for set, 0.25 for add).
   * :return: A refusal, or null when every line is valid.
   */
  static checkItemLines(lines, minQty) {
    if (!Array.isArray(lines) || lines.length === 0) {
      return App.refusal("List at least one ingredient.", "items");
    }
    if (lines.length > App.RULES.maxLines) {
      return App.refusal(`List at most ${App.RULES.maxLines} ingredients in one call.`, "items");
    }
    const seen = new Set();
    for (const line of lines) {
      if (line === null || typeof line !== "object") {
        return App.refusal("Give each line as an object with id and qty.", "items");
      }
      if (App.findIngredient(line.id) === null) {
        return App.refusal(`The catalog has no ingredient with the id "${line.id}".`, "id");
      }
      if (seen.has(line.id)) {
        return App.refusal("List each ingredient only once.", "id");
      }
      seen.add(line.id);
      if (!App.isStep(line.qty)) {
        return App.refusal("Quantities must be steps of 0.25, such as 0.5, 1 or 2.", "qty");
      }
      const item = App.findIngredient(line.id);
      const cap = App.maxQtyOf(item);
      if (line.qty < minQty || line.qty > cap) {
        return minQty > 0
          ? App.refusal(`Add at least ${minQty} and at most ${cap} ${item.unit} of ${item.name}.`, "qty")
          : App.refusal(`Set ${item.name} from 0 to ${cap} ${item.unit}; 0 removes it.`, "qty");
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Persistence: this browser's localStorage only
  // ---------------------------------------------------------------------------

  /** Save the visitor's own pantry, shopping list and receipt counter to this browser. */
  save() {
    if (typeof localStorage === "undefined") {
      return;
    }
    try {
      const pantry = [];
      for (const [id, entry] of this.pantry) {
        pantry.push({ id: id, qty: entry.qty, addedOn: entry.addedOn });
      }
      localStorage.setItem(App.RULES.storageKey, JSON.stringify({
        version: this.version,
        pantry: pantry,
        shopping: this.shopping,
        lastReceipt: this.lastReceipt,
        receiptDay: this.receiptDay,
        receiptCount: this.receiptCount,
      }));
    } catch (error) {
      // Storage can be full or switched off; the page still works for this visit.
      console.warn("Could not save the pantry in this browser", error);
    }
  }

  /** Load this browser's saved pantry, if there is one. Ignores anything that is not valid. */
  load() {
    if (typeof localStorage === "undefined") {
      return;
    }
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(App.RULES.storageKey) || "null");
    } catch (error) {
      saved = null;
    }
    if (saved === null || typeof saved !== "object") {
      return;
    }
    if (Array.isArray(saved.pantry)) {
      for (const entry of saved.pantry) {
        // Cooking leaves fractional leftovers such as 0.1 head of cabbage, so any
        // positive amount up to the line cap is loaded, not only steps of 0.25.
        const item = App.findIngredient(entry.id);
        if (item && Number.isFinite(entry.qty) && entry.qty > 0 && entry.qty <= App.maxQtyOf(item)) {
          const addedOn = /^\d{4}-\d{2}-\d{2}$/.test(entry.addedOn) ? entry.addedOn : App.today().date;
          this.pantry.set(entry.id, { qty: App.round2(entry.qty), addedOn: addedOn });
        }
      }
    }
    if (Array.isArray(saved.shopping)) {
      for (const entry of saved.shopping) {
        if (App.findIngredient(entry.id) && Number.isFinite(entry.qty) && entry.qty > 0) {
          this.shopping.push({ id: entry.id, qty: App.round2(entry.qty) });
        }
      }
    }
    if (Number.isInteger(saved.version) && saved.version >= 0) {
      this.version = saved.version;
    }
    if (saved.lastReceipt && typeof saved.lastReceipt === "object" && typeof saved.lastReceipt.receiptId === "string") {
      this.lastReceipt = saved.lastReceipt;
    }
    if (typeof saved.receiptDay === "string") {
      this.receiptDay = saved.receiptDay;
    }
    if (Number.isInteger(saved.receiptCount) && saved.receiptCount >= 0) {
      this.receiptCount = saved.receiptCount;
    }
  }

  // ---------------------------------------------------------------------------
  // The deterministic rotation engine
  // ---------------------------------------------------------------------------

  /**
   * Work out one three-recipe plan for a pantry: what it uses, what is missing, what it
   * saves and its score. Pure: changes nothing.
   *
   * :param recipeIds: The three recipe ids, Day 1 first.
   * :param servings: 1 or 2.
   * :param todayDate: Today as YYYY-MM-DD.
   * :return: The evaluated plan.
   */
  evaluatePlan(recipeIds, servings, todayDate) {
    const recipes = recipeIds.map((id) => App.findRecipe(id));
    // Total need of each ingredient across the three days (null when none is needed).
    const totalNeed = new Map();
    for (const recipe of recipes) {
      for (const need of recipe.needs) {
        const amount = App.round2(need.qty * servings);
        totalNeed.set(need.id, App.round2((totalNeed.get(need.id) || 0) + amount));
      }
    }
    // Which day first needs each ingredient.
    const firstDay = new Map();
    recipes.forEach((recipe, index) => {
      for (const need of recipe.needs) {
        if (!firstDay.has(need.id)) {
          firstDay.set(need.id, index + 1);
        }
      }
    });

    const uses = [];
    const shopping = [];
    let missingKrw = 0;
    let usedFromPantryTotal = 0;
    for (const item of App.INGREDIENTS) {
      if (!totalNeed.has(item.id)) {
        continue;
      }
      const need = totalNeed.get(item.id);
      const entry = this.pantry.get(item.id);
      const have = entry ? App.round2(entry.qty) : 0;
      const fromPantry = App.round2(Math.min(have, need));
      const toBuy = App.round2(Math.max(0, need - have));
      const estKrw = Math.round(toBuy * item.unitPriceKrw);
      missingKrw += estKrw;
      usedFromPantryTotal = App.round2(usedFromPantryTotal + fromPantry);
      const left = entry ? App.daysLeft(item.id, entry.addedOn, todayDate) : null;
      uses.push({
        id: item.id,
        name: item.name,
        have: have,
        used: need,
        unit: item.unit,
        fromPantry: fromPantry,
        toBuy: toBuy,
        daysLeft: left,
        firstUsedOnDay: firstDay.get(item.id),
      });
      if (toBuy > 0) {
        shopping.push({ id: item.id, name: item.name, qty: toBuy, unit: item.unit, estKrw: estKrw });
      }
    }

    // Coverage: the share of each pantry line that the three days use up (each capped at 100%).
    let coverageSum = 0;
    let pantryLines = 0;
    for (const [id, entry] of this.pantry) {
      if (entry.qty <= 0) {
        continue;
      }
      const item = App.findIngredient(id);
      const need = totalNeed.get(id) || 0;
      const used = Math.min(entry.qty, need);
      coverageSum += used / entry.qty;
      pantryLines += 1;
      void item;
    }
    const coveragePct = pantryLines === 0 ? 0 : Math.round((100 * coverageSum / pantryLines + Number.EPSILON) * 10) / 10;

    // Expiring first: items with 2 days or less left, scored by the day they are first used.
    const expiringUsed = [];
    let expiringSum = 0;
    for (const [id, entry] of this.pantry) {
      if (entry.qty <= 0) {
        continue;
      }
      const left = App.daysLeft(id, entry.addedOn, todayDate);
      if (left > App.RULES.expiringDays) {
        continue;
      }
      const item = App.findIngredient(id);
      const day = firstDay.get(id) || 0;
      const weight = day === 0 ? 0 : App.RULES.expiringFirstWeight[day];
      expiringSum += weight;
      expiringUsed.push({
        id: id,
        name: item.name,
        daysLeft: left,
        usedOnDay: day === 0 ? null : day,
        weight: weight,
      });
    }
    const expiringCount = expiringUsed.length;
    const expiringFirst = expiringCount === 0 ? 0 : Math.round((expiringSum / expiringCount + Number.EPSILON) * 1000) / 1000;

    // Time fit: 10 minutes average scores 1, 45 minutes scores 0.
    const totalMinutes = recipes.reduce((sum, recipe) => sum + recipe.minutes, 0);
    const averageMinutes = totalMinutes / recipes.length;
    const timeFit = Math.min(1, Math.max(0, 1 - (averageMinutes - App.RULES.timeFit.bestMinutes) / App.RULES.timeFit.spreadMinutes));

    const missingTerm = 1 - Math.min(missingKrw, App.RULES.missingCapKrw) / App.RULES.missingCapKrw;
    const score = Math.round((
      App.RULES.weights.coverage * (coveragePct / 100)
      + App.RULES.weights.expiring * expiringFirst
      + App.RULES.weights.missing * missingTerm
      + App.RULES.weights.time * timeFit
    ) * 10000) / 10000;

    const takeoutBaselineKrw = App.RULES.takeoutPerServingKrw * App.RULES.days * servings;
    const savings = {
      takeoutBaselineKrw: takeoutBaselineKrw,
      groceriesAddedKrw: missingKrw,
      estSavedKrw: takeoutBaselineKrw - missingKrw,
      note: `Chef reference: KRW 12,000 per delivery dinner per serving x ${App.RULES.days} days. Actual prices vary.`,
    };

    const planId = recipeIds.join("|");
    const days = recipes.map((recipe, index) => ({
      day: index + 1,
      recipeId: recipe.id,
      title: recipe.title,
      minutes: recipe.minutes,
    }));

    return {
      planId: planId,
      servings: servings,
      days: days,
      uses: uses,
      shopping: shopping,
      savings: savings,
      coveragePct: coveragePct,
      missingKrw: missingKrw,
      expiringFirst: expiringFirst,
      expiringCount: expiringCount,
      expiringUsed: expiringUsed,
      timeFit: Math.round(timeFit * 1000) / 1000,
      totalMinutes: totalMinutes,
      usedFromPantryTotal: usedFromPantryTotal,
      score: score,
    };
  }

  /**
   * Parse a plan id into three distinct, real recipe ids.
   *
   * :param planId: A string such as "a|b|c".
   * :return: The three recipe ids, or null when the id is not a plan id.
   */
  static parsePlanId(planId) {
    if (typeof planId !== "string") {
      return null;
    }
    const ids = planId.split("|");
    if (ids.length !== App.RULES.days) {
      return null;
    }
    const seen = new Set();
    for (const id of ids) {
      if (App.findRecipe(id) === null || seen.has(id)) {
        return null;
      }
      seen.add(id);
    }
    return ids;
  }

  /**
   * Deterministically rank three-day zero-waste dinner plans for the current pantry.
   * Read-only: changes nothing on the page (the page's own Rank plans button renders the
   * result with showRanked()).
   *
   * :param args: {servings?: 1|2, maxMinutes?: 15-45, limit?: 1-3}.
   * :return: {ok: true, today, servings, maxMinutes, limit, totalCandidates, candidates,
   *   rules}, or a refusal.
   */
  rankPlans(args = {}) {
    const input = args || {};
    if (this.pantry.size === 0) {
      return App.refusal("Your pantry is empty. Add what you have first, then rank plans.", "pantry");
    }
    const servings = input.servings === undefined ? 1 : input.servings;
    if (servings !== 1 && servings !== 2) {
      return App.refusal("Choose 1 or 2 servings.", "servings");
    }
    let maxMinutes = null;
    if (input.maxMinutes !== undefined && input.maxMinutes !== null) {
      if (!Number.isInteger(input.maxMinutes) || input.maxMinutes < App.RULES.maxMinutes.min || input.maxMinutes > App.RULES.maxMinutes.max) {
        return App.refusal(`Set maxMinutes as a whole number from ${App.RULES.maxMinutes.min} to ${App.RULES.maxMinutes.max}, or leave it out.`, "maxMinutes");
      }
      maxMinutes = input.maxMinutes;
    }
    const limit = input.limit === undefined ? App.RULES.limit.default : input.limit;
    if (!Number.isInteger(limit) || limit < App.RULES.limit.min || limit > App.RULES.limit.max) {
      return App.refusal(`Set limit from ${App.RULES.limit.min} to ${App.RULES.limit.max}.`, "limit");
    }
    const pool = maxMinutes === null ? App.RECIPES : App.RECIPES.filter((recipe) => recipe.minutes <= maxMinutes);
    if (pool.length < App.RULES.days) {
      return App.refusal(`Fewer than ${App.RULES.days} recipes fit within ${maxMinutes} minutes. Raise maxMinutes.`, "maxMinutes");
    }
    const todayDate = App.today().date;
    const candidates = [];
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = 0; j < pool.length; j += 1) {
        if (j === i) {
          continue;
        }
        for (let k = 0; k < pool.length; k += 1) {
          if (k === i || k === j) {
            continue;
          }
          candidates.push(this.evaluatePlan([pool[i].id, pool[j].id, pool[k].id], servings, todayDate));
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score
      || b.coveragePct - a.coveragePct
      || a.missingKrw - b.missingKrw
      || (a.planId < b.planId ? -1 : a.planId > b.planId ? 1 : 0));
    const top = candidates.slice(0, limit).map((plan, index) => ({ rank: index + 1, ...plan }));
    return {
      ok: true,
      today: App.today(),
      servings: servings,
      maxMinutes: maxMinutes,
      limit: limit,
      totalCandidates: candidates.length,
      candidates: top,
      rules: App.rulesState(),
    };
  }

  // ---------------------------------------------------------------------------
  // Write operations (undoable on the page)
  // ---------------------------------------------------------------------------

  /**
   * Add quantities to the pantry, keeping what is already there. A new line starts today;
   * an existing line keeps the date it entered the pantry. Every line is checked first.
   *
   * :param items: [{id, qty}] with qty a step of 0.25 from 0.25 to 30.
   * :return: {ok: true, version, pantry, added} or a refusal.
   */
  addItems(items) {
    const refused = App.checkItemLines(items, App.RULES.minAddQty);
    if (refused !== null) {
      return refused;
    }
    for (const line of items) {
      const existing = this.pantry.get(line.id);
      const after = App.round2((existing ? existing.qty : 0) + line.qty);
      const item = App.findIngredient(line.id);
      if (after > App.maxQtyOf(item)) {
        return App.refusal(`A pantry line holds at most ${App.maxQtyOf(item)} ${item.unit} of ${item.name}. It would have ${after} ${item.unit}.`, "qty");
      }
    }
    const todayDate = App.today().date;
    const added = [];
    for (const line of items) {
      const existing = this.pantry.get(line.id);
      if (existing) {
        existing.qty = App.round2(existing.qty + line.qty);
      } else {
        this.pantry.set(line.id, { qty: App.round2(line.qty), addedOn: todayDate });
      }
      const item = App.findIngredient(line.id);
      added.push(`${item.name} ${App.qtyText(line.qty)} ${item.unit}`);
    }
    this.version += 1;
    this.plans = null;
    this.pending = null;
    this.pantryMessage = `Added ${added.join(", ")}. ${this.pantry.size} ingredient${this.pantry.size === 1 ? "" : "s"} in your pantry.`;
    this.planMessage = "";
    this.save();
    this.renderAll();
    return { ok: true, version: this.version, pantry: this.pantryState(), added: added };
  }

  /**
   * Set exact pantry quantities for the listed ingredients (0 removes one); unlisted
   * ingredients stay as they are. Every line is checked before anything changes.
   *
   * :param items: [{id, qty}] with qty a step of 0.25 from 0 to 30.
   * :return: {ok: true, version, pantry, changes} or a refusal.
   */
  setQuantities(items) {
    const refused = App.checkItemLines(items, 0);
    if (refused !== null) {
      return refused;
    }
    const todayDate = App.today().date;
    const changes = [];
    for (const line of items) {
      const item = App.findIngredient(line.id);
      if (line.qty === 0) {
        this.pantry.delete(line.id);
        changes.push(`${item.name} removed`);
      } else if (this.pantry.has(line.id)) {
        this.pantry.get(line.id).qty = App.round2(line.qty);
        changes.push(`${item.name} ${App.qtyText(line.qty)} ${item.unit}`);
      } else {
        this.pantry.set(line.id, { qty: App.round2(line.qty), addedOn: todayDate });
        changes.push(`${item.name} ${App.qtyText(line.qty)} ${item.unit}`);
      }
    }
    this.version += 1;
    this.plans = null;
    this.pending = null;
    this.pantryMessage = `Pantry updated: ${changes.join(", ")}.`;
    this.planMessage = "";
    this.save();
    this.renderAll();
    return { ok: true, version: this.version, pantry: this.pantryState(), changes: changes };
  }

  /** Change one ingredient by a step (the − and + buttons). 0 removes it. */
  changeQuantity(id, change) {
    const current = this.pantry.has(id) ? this.pantry.get(id).qty : 0;
    const item = App.findIngredient(id);
    const next = Math.min(item ? App.maxQtyOf(item) : App.RULES.maxQty, Math.max(0, App.round2(current + change)));
    return this.setQuantities([{ id: id, qty: next }]);
  }

  // ---------------------------------------------------------------------------
  // The irreversible operation: cooking (committing) a plan
  // ---------------------------------------------------------------------------

  /**
   * Check a cook request without changing anything. The confirmation dialog and
   * commitPlan() both call this, so the visitor sees exactly what will be deducted.
   *
   * :param args: {planId, servings, expectedVersion}.
   * :return: A refusal, or {ok: true, planId, servings, days, uses, shopping, savings,
   *   coveragePct, expiringUsed, totalMinutes, score}.
   */
  checkCommit(args) {
    const input = args || {};
    const recipeIds = App.parsePlanId(input.planId);
    if (recipeIds === null) {
      return App.refusal("That plan id is not one of this kitchen's three-day plans. Rank plans again and choose a candidate.", "planId");
    }
    if (input.servings !== 1 && input.servings !== 2) {
      return App.refusal("Choose 1 or 2 servings.", "servings");
    }
    if (input.expectedVersion !== this.version) {
      return App.refusal("Your pantry has changed since this plan was read. Read the pantry again and check the plan with the visitor before cooking.", "expectedVersion");
    }
    const todayDate = App.today().date;
    const plan = this.evaluatePlan(recipeIds, input.servings, todayDate);
    if (plan.usedFromPantryTotal <= 0) {
      return App.refusal("Nothing in your pantry is used by this plan, so there is nothing to cook. Add ingredients first.", "pantry");
    }
    return {
      ok: true,
      planId: plan.planId,
      servings: plan.servings,
      days: plan.days,
      uses: plan.uses.map((use) => ({
        id: use.id,
        name: use.name,
        have: use.have,
        used: use.used,
        unit: use.unit,
        fromPantry: use.fromPantry,
        toBuy: use.toBuy,
      })),
      shopping: plan.shopping,
      savings: plan.savings,
      coveragePct: plan.coveragePct,
      expiringUsed: plan.expiringUsed,
      totalMinutes: plan.totalMinutes,
      missingKrw: plan.missingKrw,
      score: plan.score,
    };
  }

  /**
   * Cook (commit) a three-day plan: deduct what the pantry gives, add the missing items
   * to the shopping list, issue a receipt (ZWP-YYYY-MM-DD-NNN) and raise the version.
   * Cannot be undone.
   *
   * :param args: {planId, servings, expectedVersion}.
   * :return: {ok: true, receipt, version, pantry} or a refusal.
   */
  commitPlan(args) {
    const check = this.checkCommit(args);
    if (!check.ok) {
      return check;
    }
    // Deduct the pantry: cooking uses it up.
    for (const use of check.uses) {
      if (use.fromPantry <= 0) {
        continue;
      }
      const entry = this.pantry.get(use.id);
      const left = App.round2(entry.qty - use.fromPantry);
      if (left <= 0) {
        this.pantry.delete(use.id);
      } else {
        entry.qty = left;
      }
    }
    // Add the missing items to the shopping list, merging with lines already there.
    for (const line of check.shopping) {
      const existing = this.shopping.find((entry) => entry.id === line.id);
      if (existing) {
        existing.qty = App.round2(existing.qty + line.qty);
      } else {
        this.shopping.push({ id: line.id, qty: App.round2(line.qty) });
      }
    }
    const today = App.today();
    if (this.receiptDay !== today.date) {
      this.receiptDay = today.date;
      this.receiptCount = 0;
    }
    this.receiptCount += 1;
    const receiptId = `ZWP-${today.date}-${String(this.receiptCount).padStart(3, "0")}`;
    this.version += 1;
    const receipt = {
      receiptId: receiptId,
      issuedDate: today.date,
      issuedOn: today.day,
      planId: check.planId,
      servings: check.servings,
      days: check.days,
      uses: check.uses,
      shoppingAdded: check.shopping,
      shoppingList: this.shoppingState().items,
      savings: check.savings,
      coveragePct: check.coveragePct,
      expiringUsed: check.expiringUsed,
      totalMinutes: check.totalMinutes,
      pantryVersionBefore: args.expectedVersion,
      pantryVersionAfter: this.version,
    };
    this.lastReceipt = receipt;
    this.plans = null;
    this.pending = null;
    // An old refusal or a stale candidate list must not sit next to the new receipt.
    this.planMessage = "";
    this.pantryMessage = `Cooked a 3-day plan: ${receiptId}.`;
    this.cookConfirm.hidden = true;
    this.candidateList.replaceChildren();
    this.save();
    this.renderAll();
    return {
      ok: true,
      receipt: JSON.parse(JSON.stringify(receipt)),
      version: this.version,
      pantry: this.pantryState(),
    };
  }

  // ---------------------------------------------------------------------------
  // Other page operations
  // ---------------------------------------------------------------------------

  /** Clear the shopping list (page button). Undoable in the sense that it only affects the list. */
  clearShopping() {
    this.shopping = [];
    this.save();
    this.renderShopping();
    return { ok: true, shopping: this.shoppingState() };
  }

  /** Replace the pantry with the sample pantry (page button). */
  loadSample() {
    const todayDate = App.today().date;
    this.pantry.clear();
    for (const entry of App.SAMPLE) {
      this.pantry.set(entry.id, { qty: entry.qty, addedOn: App.addDays(todayDate, -entry.daysAgo) });
    }
    this.version += 1;
    this.plans = null;
    this.pending = null;
    this.pantryMessage = `Sample pantry loaded: ${this.pantry.size} ingredients, some already close to their reference shelf life.`;
    this.planMessage = "";
    this.cookConfirm.hidden = true;
    this.save();
    this.renderAll();
    return { ok: true, version: this.version, pantry: this.pantryState() };
  }

  /** Empty the pantry and clear the shopping list and receipt (page button). */
  reset() {
    this.pantry.clear();
    this.shopping = [];
    this.lastReceipt = null;
    this.plans = null;
    this.pending = null;
    this.version += 1;
    this.pantryMessage = "Pantry reset. Tap ingredients to add what you have.";
    this.planMessage = "";
    this.copyMessage = "";
    this.cookConfirm.hidden = true;
    this.save();
    this.renderAll();
    return { ok: true, version: this.version, pantry: this.pantryState() };
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  /** Wire the page's own buttons and draw the first view. */
  start() {
    this.load();
    this.sampleButton.addEventListener("click", () => this.loadSample());
    this.resetButton.addEventListener("click", () => this.reset());
    this.rankButton.addEventListener("click", () => this.showRanked());
    this.cookYes.addEventListener("click", () => this.confirmPending());
    this.cookNo.addEventListener("click", () => this.cancelPending());
    this.clearShoppingButton.addEventListener("click", () => this.clearShopping());
    this.copyButton.addEventListener("click", () => this.copyJson());
    this.renderPantryGrid();
    this.renderAll();
  }

  /** Draw everything from the current state. Never moves focus. */
  renderAll() {
    this.renderPantry();
    this.renderShopping();
    this.renderCandidates();
    this.renderReceipt();
    this.renderVersion();
  }

  /** Draw the 28 ingredient chips; a tap adds one step. */
  renderPantryGrid() {
    this.pantryGrid.replaceChildren();
    for (const item of App.INGREDIENTS) {
      const chip = App.button(`${item.name} +`, `Add ${item.name} to your pantry`, () => {
        this.addItems([{ id: item.id, qty: item.step }]);
      }, "chip");
      this.pantryGrid.append(chip);
    }
  }

  /** Draw the visitor's pantry, soonest to expire first. */
  renderPantry() {
    const lines = this.pantryState();
    this.pantryList.replaceChildren();
    for (const line of lines) {
      const row = App.element("li", undefined, "pantry-row");
      const head = App.element("div", undefined, "pantry-head");
      head.append(App.element("strong", line.name));
      const badgeText = line.daysLeft === 0
        ? "At its limit · use first"
        : line.expiring
          ? `${line.daysLeft} day${line.daysLeft === 1 ? "" : "s"} left · use first`
          : `${line.daysLeft} of ${line.shelfDays} days left`;
      head.append(App.element("span", `${App.qtyText(line.qty)} ${line.unit}`, "pantry-qty"));
      head.append(App.element("span", badgeText, line.expiring ? "badge expiring" : "badge"));
      const controls = App.element("div", undefined, "stepper");
      const item = App.findIngredient(line.id);
      controls.append(
        App.button("−", `Decrease ${line.name}`, () => this.changeQuantity(line.id, -item.step)),
        App.button("+", `Increase ${line.name}`, () => this.changeQuantity(line.id, item.step)),
        App.button("Remove", `Remove ${line.name}`, () => this.setQuantities([{ id: line.id, qty: 0 }]), "remove"),
      );
      row.append(head, controls);
      this.pantryList.append(row);
    }
    this.emptyPantry.hidden = lines.length > 0;
    this.pantryStatus.textContent = this.pantryMessage;
  }

  /** Draw the shopping list from cooked plans. */
  renderShopping() {
    const shopping = this.shoppingState();
    this.shoppingList.replaceChildren();
    for (const line of shopping.items) {
      this.shoppingList.append(App.element("li", `${line.name} — ${App.qtyText(line.qty)} ${line.unit} (≈ ${App.won(line.estKrw)})`));
    }
    this.emptyShopping.hidden = shopping.items.length > 0;
    this.clearShoppingButton.disabled = shopping.items.length === 0;
  }

  /** Draw the last ranked candidates. */
  renderCandidates() {
    this.candidateList.replaceChildren();
    if (this.plans === null) {
      return;
    }
    const letters = ["A", "B", "C"];
    for (const plan of this.plans.candidates) {
      const card = App.element("article", undefined, "plan-card");
      const letter = letters[plan.rank - 1] || String(plan.rank);
      card.append(App.element("h3", `Plan ${letter} · ${App.qtyText(plan.coveragePct)}% of your pantry used`));
      const menu = plan.days.map((day) => `Day ${day.day}: ${day.title} (${day.minutes} min)`).join(" → ");
      card.append(App.element("p", menu, "plan-menu"));
      const expiringText = plan.expiringCount === 0
        ? "Nothing is expiring within 2 days."
        : plan.expiringUsed.map((item) => `${item.name} (${item.daysLeft} day${item.daysLeft === 1 ? "" : "s"} left)${item.usedOnDay ? ` → Day ${item.usedOnDay}` : " → not used"}`).join(", ");
      card.append(App.element("p", `Expiring first: ${expiringText}`, "plan-expiring"));
      card.append(App.element("p", `Buys ≈ ${App.won(plan.missingKrw)} · Est. saved ≈ ${App.won(plan.savings.estSavedKrw)} · ${plan.totalMinutes} min total`, "plan-stats"));
      const usesText = plan.uses.map((use) => `${use.name}: have ${App.qtyText(use.have)}, use ${App.qtyText(use.used)} ${use.unit}, buy ${App.qtyText(use.toBuy)}`).join("; ");
      card.append(App.element("p", `Uses — ${usesText}`, "plan-uses"));
      const buyText = plan.shopping.length ? plan.shopping.map((line) => `${line.name} ${App.qtyText(line.qty)} ${line.unit} ≈ ${App.won(line.estKrw)}`).join(", ") : "nothing";
      card.append(App.element("p", `To buy — ${buyText}`, "plan-shopping"));
      const cook = App.button("Cook this plan", `Cook Plan ${letter}`, () => this.onCookClick(plan), "primary");
      card.append(cook);
      this.candidateList.append(card);
    }
  }

  /** Draw the receipt and its Plan JSON. */
  renderReceipt() {
    const receipt = this.lastReceipt;
    if (receipt === null) {
      this.receiptPanel.hidden = true;
      return;
    }
    this.receiptPanel.hidden = false;
    this.receiptId.textContent = receipt.receiptId;
    this.receiptBody.replaceChildren();
    this.receiptBody.append(App.element("p", `Issued ${receipt.issuedOn} · Plan ${receipt.planId} · ${receipt.servings} serving${receipt.servings === 1 ? "" : "s"}`));
    this.receiptBody.append(App.element("p", receipt.days.map((day) => `Day ${day.day}: ${day.title} (${day.minutes} min)`).join(" → ")));
    const deducted = receipt.uses.filter((use) => use.fromPantry > 0).map((use) => `${use.name} ${App.qtyText(use.fromPantry)} ${use.unit}`).join(", ");
    this.receiptBody.append(App.element("p", `Deducted from pantry: ${deducted || "nothing"}`));
    const added = receipt.shoppingAdded.length ? receipt.shoppingAdded.map((line) => `${line.name} ${App.qtyText(line.qty)} ${line.unit} (≈ ${App.won(line.estKrw)})`).join(", ") : "nothing";
    this.receiptBody.append(App.element("p", `Added to shopping list: ${added}`));
    this.receiptBody.append(App.element("p", `Estimated groceries ≈ ${App.won(receipt.savings.groceriesAddedKrw)} · Est. saved ≈ ${App.won(receipt.savings.estSavedKrw)} against ${App.won(receipt.savings.takeoutBaselineKrw)} of delivery dinners`));
    this.planJson.textContent = JSON.stringify(App.planJsonOf(receipt), null, 2);
    this.copyStatus.textContent = this.copyMessage;
  }

  /** Draw the pantry version. */
  renderVersion() {
    this.versionLabel.textContent = `Pantry version ${this.version}`;
  }

  /**
   * The portable Plan JSON for a receipt or a candidate: menu, usage, shopping list, and
   * the savings formula with its numbers.
   */
  static planJsonOf(receipt) {
    return {
      version: 1,
      receiptId: receipt.receiptId,
      planId: receipt.planId,
      servings: receipt.servings,
      days: receipt.days.map((day) => ({ day: day.day, recipeId: day.recipeId, title: day.title, minutes: day.minutes })),
      uses: receipt.uses.map((use) => ({
        id: use.id,
        name: use.name,
        have: use.have,
        used: use.used,
        unit: use.unit,
        fromPantry: use.fromPantry,
        toBuy: use.toBuy,
      })),
      shopping: receipt.shoppingAdded.map((line) => ({ id: line.id, name: line.name, qty: line.qty, unit: line.unit, estKrw: line.estKrw })),
      savings: {
        takeoutBaselineKrw: receipt.savings.takeoutBaselineKrw,
        groceriesAddedKrw: receipt.savings.groceriesAddedKrw,
        estSavedKrw: receipt.savings.estSavedKrw,
        note: receipt.savings.note,
      },
      coveragePct: receipt.coveragePct,
    };
  }

  // ---------------------------------------------------------------------------
  // Page handlers (they may move focus; the operations never do)
  // ---------------------------------------------------------------------------

  /** Read the visitor's choices and show ranked plans (the Rank plans button). */
  showRanked() {
    const servings = Number(this.servingsSelect.value) === 2 ? 2 : 1;
    const rawMax = this.maxMinutesSelect.value;
    const args = { servings: servings, limit: App.RULES.limit.default };
    if (rawMax !== undefined && rawMax !== null && String(rawMax) !== "") {
      args.maxMinutes = Number(rawMax);
    }
    const result = this.rankPlans(args);
    if (!result.ok) {
      this.plans = null;
      this.planMessage = result.reason;
      this.renderCandidates();
      this.planStatus.textContent = this.planMessage;
      return result;
    }
    this.plans = result;
    const letters = ["A", "B", "C"];
    const top = result.candidates[0];
    this.planMessage = `${result.totalCandidates} three-day plans ranked. Top plan (Plan A) uses ${App.qtyText(top.coveragePct)}% of your pantry and buys ≈ ${App.won(top.missingKrw)}.`;
    this.cookConfirm.hidden = true;
    this.renderCandidates();
    this.planStatus.textContent = this.planMessage;
    void letters;
    return result;
  }

  /** "Cook this plan" on a candidate card: run the read-only check and show the inline confirm. */
  onCookClick(plan) {
    const args = { planId: plan.planId, servings: plan.servings, expectedVersion: this.version };
    const check = this.checkCommit(args);
    if (!check.ok) {
      this.pending = null;
      this.cookConfirm.hidden = true;
      this.planMessage = check.reason;
      this.planStatus.textContent = this.planMessage;
      return check;
    }
    this.pending = args;
    this.cookDetails.replaceChildren();
    this.cookDetails.append(App.element("p", check.days.map((day) => `Day ${day.day}: ${day.title}`).join(" → ")));
    const deducted = check.uses.filter((use) => use.fromPantry > 0).map((use) => `${use.name} ${App.qtyText(use.fromPantry)} ${use.unit}`).join(", ");
    this.cookDetails.append(App.element("p", `Deducts from your pantry: ${deducted}`));
    const added = check.shopping.length ? check.shopping.map((line) => `${line.name} ${App.qtyText(line.qty)} ${line.unit} (≈ ${App.won(line.estKrw)})`).join(", ") : "nothing";
    this.cookDetails.append(App.element("p", `Adds to your shopping list: ${added}`));
    this.cookDetails.append(App.element("p", `Est. saved ≈ ${App.won(check.savings.estSavedKrw)}. This can't be undone.`));
    this.planMessage = "";
    this.planStatus.textContent = "";
    this.cookConfirm.hidden = false;
    return check;
  }

  /** The inline confirm's "Cook it & deduct" button. */
  confirmPending() {
    if (this.pending === null) {
      return App.refusal("Choose a plan to cook first.", "planId");
    }
    this.cookConfirm.hidden = true;
    const result = this.commitPlan(this.pending);
    if (result.ok) {
      this.receiptPanel.focus?.();
    }
    return result;
  }

  /** The inline confirm's "Not yet" button. */
  cancelPending() {
    this.pending = null;
    this.cookConfirm.hidden = true;
    this.planMessage = "Not cooked. Nothing was changed.";
    this.planStatus.textContent = this.planMessage;
    return { ok: true, cancelled: true };
  }

  /** Copy the Plan JSON to the clipboard, when the browser offers one. */
  async copyJson() {
    const text = this.planJson.textContent;
    if (!text) {
      this.copyMessage = "Cook a plan first to get its Plan JSON.";
      this.copyStatus.textContent = this.copyMessage;
      return;
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        this.copyMessage = "Plan JSON copied to the clipboard.";
      } else {
        this.copyMessage = "Select the JSON above and copy it.";
      }
    } catch (error) {
      this.copyMessage = "Could not reach the clipboard. Select the JSON above and copy it.";
    }
    this.copyStatus.textContent = this.copyMessage;
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports this
// file for its data in a hidden frame that has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#pantry-grid")) {
  App.page = new App();
  App.page.start();
}
