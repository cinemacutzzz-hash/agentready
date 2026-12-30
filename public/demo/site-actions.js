// Registers the Visa Sahayak demo portal's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own buttons and forms share one set of rules. This module
// imports script.js by the same URL index.html loads it from, so both use one page state.
//
// Permission scopes ("effect"):
//   read          - reads the portal's data; runs without asking.
//   write         - changes the application form draft; runs without asking; undo by
//                   filling or clearing the form again.
//   irreversible  - files a demo application; the runtime asks the visitor to confirm
//                   first, with a summary of every field.
import { App } from "./script.js";

const FIELD_SCHEMAS = {
  serviceId: {
    type: "string",
    enum: ["tourist", "business", "medical"],
    description: "Which eVisa: tourist (₹2,500, 3 working days, up to 30 days), business (₹4,000, 2 working days, up to 15 days) or medical (₹1,500, 5 working days, up to 60 days).",
  },
  fullName: {
    type: "string",
    maxLength: 120,
    description: "Full name as printed on the passport, at least two words. Example: Ananya Menon.",
  },
  surname: {
    type: "string",
    maxLength: 80,
    description: "Surname as printed on the passport. Example: Menon.",
  },
  passportNumber: {
    type: "string",
    maxLength: 20,
    description: "Passport number, 6 to 12 letters and digits. Example: M1234567.",
  },
  nationality: {
    type: "string",
    maxLength: 60,
    description: "Nationality as a word, for example Indian.",
  },
  travelDate: {
    type: "string",
    maxLength: 10,
    description: "Intended travel date as YYYY-MM-DD. Must be today or later and at least 7 days from today (the page returns the earliest accepted date in a refusal).",
  },
  email: {
    type: "string",
    maxLength: 120,
    description: "Email address for the decision, for example name@example.com.",
  },
};

class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.portalStateAction());
    actions.register(SiteActions.searchServicesAction());
    actions.register(SiteActions.fillApplicationFormAction());
    actions.register(SiteActions.checkApplicationStatusAction());
    actions.register(SiteActions.submitApplicationAction());
  }

  // ------------------------------------------------------------------ read

  static portalStateAction() {
    return {
      name: "get_portal_state",
      description: "Read the portal's data and current state: the three eVisas with fees, processing times, stay limits, entry rules and required documents; the policies; the current application form draft with its version and which fields are still empty; today's date; sample tracking references; and the latest demo application submitted in this tab. Call it before answering questions about services, fees, documents or policies, and again whenever a turn needs the current draft. The visitor can also edit the form directly on the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.portalState,
    };
  }

  static portalState() {
    return App.page.getState();
  }

  static searchServicesAction() {
    return {
      name: "search_services",
      description: "Search the eVisa services and policies for a keyword or phrase, for example \"medical\", \"fee\", \"passport\" or \"refund\". Returns the matching services and policies. Call website_get_portal_state instead when you need the full list, the current draft or today's date.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", maxLength: 200, description: "Words to look for in the services and policies." },
        },
        required: ["query"],
        additionalProperties: false,
      },
      execute: SiteActions.searchServices,
    };
  }

  static searchServices(args) {
    return App.page.searchServices(args.query);
  }

  static checkApplicationStatusAction() {
    return {
      name: "check_application_status",
      description: "Track an eVisa application by its reference and the applicant's surname. Both must match the record. Returns the status, service, travel date and note, or ok false with a reason. Sample references are listed by website_get_portal_state (for example VS-7K2M9Q with surname Menon). Call it whenever the visitor asks about an application's status.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          reference: { type: "string", maxLength: 20, description: "Reference code like VS-7K2M9Q." },
          surname: { type: "string", maxLength: 80, description: "Applicant's surname as on the application." },
        },
        required: ["reference", "surname"],
        additionalProperties: false,
      },
      execute: SiteActions.checkApplicationStatus,
    };
  }

  static checkApplicationStatus(args) {
    return App.page.checkApplicationStatus(args);
  }

  // ------------------------------------------------------------------ write

  static fillApplicationFormAction() {
    return {
      name: "fill_application_form",
      description: "Fill one or more fields of the visible eVisa application form on the page. Only valid values are stored; a refusal changes nothing. Returns the new draft with its version and the fields still empty. This does not submit anything. Call it when the visitor asks you to put their details into the form, after website_get_portal_state shows what is missing or already filled.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: FIELD_SCHEMAS,
        additionalProperties: false,
      },
      execute: SiteActions.fillApplicationForm,
    };
  }

  static fillApplicationForm(args) {
    return App.page.fillApplicationForm(args);
  }

  // ------------------------------------------------------------------ irreversible

  static submitApplicationAction() {
    return {
      name: "submit_application",
      description: "File the demo eVisa application with the applicant's details. This is irreversible in this demo: once submitted the record cannot be edited or removed, although nothing is sent to a server and no fee is charged. Before calling it, collect every required field the visitor has not given yet; do not invent details. The runtime shows the visitor a confirmation card with a summary, and nothing is filed unless they confirm. Supply every field in one call. On success returns the reference code (VS-XXXXXX), which stays valid for tracking in this tab. A refusal explains what to fix; fix it and retry.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        properties: {
          ...FIELD_SCHEMAS,
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Optional: the draft version from the latest website_get_portal_state, to refuse a stale call.",
          },
        },
        required: ["serviceId", "fullName", "surname", "passportNumber", "nationality", "travelDate", "email"],
        additionalProperties: false,
      },
      execute: SiteActions.submitApplication,
    };
  }

  static submitApplication(args) {
    return App.page.submitApplication(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
