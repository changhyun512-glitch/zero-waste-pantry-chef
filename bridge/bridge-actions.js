// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// Shared here: the read get_pantry_state — the public kitchen data (28-ingredient catalog,
// 15-recipe index, rules, page facts) plus the quantities the visitor saved in THIS
// browser (same-origin localStorage, the visitor's own data, no account and no personal
// details). No write is shared.
import { App } from "../script.js";
// Parsing a page needs the runtime's Trusted Types policy where the site turns them on.
import { trustedHtml } from "../runtime/trusted-types.js";

/**
 * Shares this site's read with the partner sites that call its network.
 *
 * A partner's agent calls it from the partner's page. The read runs here, in a hidden
 * frame on this site's origin, with this site's own data code. It cannot see the page or
 * anything that belongs to another visitor.
 */
class BridgeActions {
  /**
   * The sites allowed to call this read. "*" shares it with every site on the web: it
   * returns only the public kitchen data and the calling visitor's own saved pantry
   * quantities (read from this origin's localStorage in the visitor's own browser).
   */
  static EVERY_SITE = ["*"];

  /** The site's page, for facts that only its HTML holds. */
  static PAGE = new URL("../index.html", import.meta.url).href;

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
  }

  /**
   * Describe the shared read of the kitchen data and the visitor's saved pantry.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      // The page's own action has the same name and input, so the network's instructions
      // fit both.
      name: "get_pantry_state",
      description: "Read the Zero-Waste Pantry Chef kitchen data: the 28-ingredient catalog with chef reference unit prices and shelf lives, the 15-recipe index (ids, titles, minutes, needs, tags), the ranking and savings rules, the page facts, today's date, and the pantry quantities the visitor saved in this browser (may be empty). Changes nothing. Call it before answering about what this pantry can cook.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  /**
   * Read the kitchen data, the page facts and the visitor's own saved pantry.
   *
   * :return: A promise of the state.
   */
  static async readState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    const todayDate = App.today().date;
    return {
      today: App.today(),
      pantry: BridgeActions.savedPantry(todayDate),
      savedPantryNote: "Pantry quantities come from this browser's localStorage for this site only; an empty list means the visitor has not saved a pantry here.",
      catalog: App.catalogState(),
      recipes: App.recipeIndex(),
      rules: App.rulesState(),
      pageFacts: App.factsIn(page),
      canCook: false,
    };
  }

  /**
   * Read the visitor's own saved pantry quantities from this origin's localStorage.
   * Never throws: without storage (or with a broken value) it returns an empty list.
   *
   * :param todayDate: Today as YYYY-MM-DD.
   * :return: The pantry lines with days left, soonest to expire first.
   */
  static savedPantry(todayDate) {
    if (typeof localStorage === "undefined") {
      return [];
    }
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(App.RULES.storageKey) || "null");
    } catch (error) {
      saved = null;
    }
    if (saved === null || typeof saved !== "object" || !Array.isArray(saved.pantry)) {
      return [];
    }
    const lines = [];
    for (const entry of saved.pantry) {
      const item = App.findIngredient(entry.id);
      // Cooking leaves fractional leftovers such as 0.1 head of cabbage, so any
      // positive amount up to the line cap counts.
      if (!item || !Number.isFinite(entry.qty) || entry.qty <= 0 || entry.qty > App.maxQtyOf(item)) {
        continue;
      }
      const addedOn = /^\d{4}-\d{2}-\d{2}$/.test(entry.addedOn) ? entry.addedOn : todayDate;
      const left = App.daysLeft(item.id, addedOn, todayDate);
      lines.push({
        id: item.id,
        name: item.name,
        qty: App.round2(entry.qty),
        unit: item.unit,
        addedOn: addedOn,
        daysLeft: left,
        expiring: left <= App.RULES.expiringDays,
      });
    }
    lines.sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name));
    return lines;
  }

  /**
   * Fetch the site's page and parse it, so its facts can be read as on the page.
   *
   * :param url: The page's address.
   * :return: A promise of the parsed document.
   * :raises Error: When there is no DOMParser, or the page cannot be read.
   */
  static async readPage(url) {
    // Check first: Node has fetch but no DOMParser, so a test never sends a real request.
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
