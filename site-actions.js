// Registers Zero-Waste Pantry Chef's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own buttons share one set of rules. This module imports
// script.js by the same URL index.html loads it from, so both use the same page state.
import { App } from "./script.js";

/**
 * Describes the pantry page's operations as actions the agents can call.
 *
 * The runtime checks arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first. Operations refuse bad input by
 * returning {ok: false, reason, field} and change nothing then.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.getPantryStateAction());
    actions.register(SiteActions.rankMealPlansAction());
    actions.register(SiteActions.addPantryItemsAction());
    actions.register(SiteActions.setPantryQuantitiesAction());
    actions.register(SiteActions.commitMealPlanAction());
  }

  /**
   * Read the page's data and current state.
   *
   * :return: The action definition.
   */
  static getPantryStateAction() {
    return {
      name: "get_pantry_state",
      description: "Read this kitchen page's state: today's date and weekday, the pantry version, the visitor's pantry lines (qty, unit, days left, expiring), the shopping list, the last receipt, the 28-ingredient catalog with chef reference unit prices and shelf lives, the 15-recipe index (ids, titles, minutes, needs, tags), the page facts and the ranking rules. Call it before answering about the pantry, expiry, ingredients, recipes, plans, shopping or receipts, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getPantryState,
    };
  }

  /** Return a fresh copy of the page state. */
  static getPantryState() {
    return App.page.getState();
  }

  /**
   * Rank three-day plans for the current pantry. Read-only: changes nothing.
   *
   * :return: The action definition.
   */
  static rankMealPlansAction() {
    return {
      name: "rank_meal_plans",
      description: "Rank chef-designed three-day dinner plans for the visitor's current pantry. Read-only: changes nothing on the page. Returns up to limit candidates (best first), each with planId, days, coveragePct, expiring-first use, per-ingredient uses (have, used, fromPantry, toBuy), shopping with reference costs, savings estimate and score, plus the formulas. Call it when the visitor asks what to cook or for a plan, after reading state in the same turn. Refuses with ok false when the pantry is empty.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          servings: {
            type: "integer",
            enum: [1, 2],
            default: 1,
            description: "How many people each dinner serves: 1 or 2. Default 1.",
          },
          maxMinutes: {
            type: "integer",
            minimum: 15,
            maximum: 45,
            description: "Optional: every recipe in the plan must take at most this many minutes (15 to 45). Leave it out for any time.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 3,
            default: 3,
            description: "How many top plans to return, 1 to 3. Default 3.",
          },
        },
      },
      execute: SiteActions.rankMealPlans,
    };
  }

  /** Rank plans through the page's own engine. */
  static rankMealPlans(args) {
    return App.page.rankPlans(args);
  }

  /**
   * Add ingredients to the pantry (undoable on the page).
   *
   * :return: The action definition.
   */
  static addPantryItemsAction() {
    return {
      name: "add_pantry_items",
      description: "Call it only when the visitor asks to add ingredients to their pantry. Adds each ingredient's quantity (steps of 0.25, from 0.25 up to that ingredient's maxQty: 30 units per line for most, 2000 g for flour) to the visible pantry, keeping what is there; a new line starts today. Uses ids from website_get_pantry_state. Checks every line before changing any. Returns ok true with the new version and pantry, or ok false with a reason. Undoable on the page; does not cook or order anything.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          items: {
            type: "array",
            minItems: 1,
            maxItems: App.RULES.maxLines,
            description: "One line per ingredient to add, each ingredient once.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "qty"],
              properties: {
                id: {
                  type: "string",
                  enum: App.page.catalogIds(),
                  description: "Ingredient id from website_get_pantry_state (catalog).",
                },
                qty: {
                  type: "number",
                  minimum: 0.25,
                  maximum: 2000,
                  description: "How many of the ingredient's unit to add, in steps of 0.25 (for example 0.5 for half a cabbage, 2 for two eggs; flour is in grams, up to 2000). A line holds at most its catalog maxQty (30 units, or 2000 g for flour).",
                },
              },
            },
          },
        },
      },
      execute: SiteActions.addPantryItems,
    };
  }

  /** Add ingredients through the page's own pantry operation. */
  static addPantryItems(args) {
    return App.page.addItems(args.items);
  }

  /**
   * Set exact pantry quantities (undoable on the page).
   *
   * :return: The action definition.
   */
  static setPantryQuantitiesAction() {
    return {
      name: "set_pantry_quantities",
      description: "Call it only when the visitor asks to change or remove ingredients in their pantry. Sets the exact quantity of each listed ingredient (steps of 0.25, from 0 up to its catalog maxQty; 0 removes it); unlisted ingredients stay. Uses ids from website_get_pantry_state. Checks every line before changing any. Returns ok true with the new version and pantry, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          items: {
            type: "array",
            minItems: 1,
            maxItems: App.RULES.maxLines,
            description: "One line per ingredient to set, each ingredient once.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "qty"],
              properties: {
                id: {
                  type: "string",
                  enum: App.page.catalogIds(),
                  description: "Ingredient id from website_get_pantry_state (catalog).",
                },
                qty: {
                  type: "number",
                  minimum: 0,
                  maximum: 2000,
                  description: "The exact new quantity in the ingredient's unit, in steps of 0.25, from 0 to its catalog maxQty (30 units, or 2000 g for flour); 0 removes the ingredient.",
                },
              },
            },
          },
        },
      },
      execute: SiteActions.setPantryQuantities,
    };
  }

  /** Set quantities through the page's own pantry operation. */
  static setPantryQuantities(args) {
    return App.page.setQuantities(args.items);
  }

  /**
   * Cook (commit) a three-day plan. The visitor must confirm first.
   *
   * :return: The action definition.
   */
  static commitMealPlanAction() {
    return {
      name: "commit_meal_plan",
      description: "Cook (commit) one three-day plan: deducts its ingredients from the pantry, adds the missing items to the shopping list and issues a receipt. Cannot be undone. Pass planId exactly as returned by website_rank_meal_plans, servings 1 or 2, and expectedVersion (the latest pantry version in this turn from website_get_pantry_state, or from a pantry change made after that read). In the turn you call it, first call website_get_pantry_state and wait for its result: results from earlier turns are not kept, and a stale version is refused. The browser asks the visitor to confirm before anything runs. Returns the receipt, or ok false with a reason when nothing in the pantry is used by the plan.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["planId", "servings", "expectedVersion"],
        properties: {
          planId: {
            type: "string",
            minLength: 11,
            maxLength: 200,
            description: "The exact planId from a candidate returned by website_rank_meal_plans, such as recipe_a|recipe_b|recipe_c (Day 1|Day 2|Day 3).",
          },
          servings: {
            type: "integer",
            enum: [1, 2],
            description: "Servings per dinner: 1 or 2, as the visitor chose.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest pantry version in this turn: from website_get_pantry_state, or from a pantry change made after that read.",
          },
        },
      },
      execute: SiteActions.commitMealPlan,
    };
  }

  /** Cook through the same operation the page's own confirm uses. */
  static commitMealPlan(args) {
    return App.page.commitPlan(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
