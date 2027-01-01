// Visa Sahayak — demo citizen services portal (eVisa). Page logic and state.
//
// App.page is the single page object. The page's own buttons and forms, the agent's
// website_* tools (site-actions.js) and the assistant (site.js) all call the same
// methods here, so every path follows one set of rules.
//
// The module also loads in Node (no document), so tests can use App directly.

const FIELD_ORDER = [
  "serviceId",
  "fullName",
  "surname",
  "passportNumber",
  "nationality",
  "travelDate",
  "email",
];

const FIELD_LABELS = {
  serviceId: "Service",
  fullName: "Full name (as on passport)",
  surname: "Surname",
  passportNumber: "Passport number",
  nationality: "Nationality",
  travelDate: "Intended travel date",
  email: "Email address",
};

export class App {
  static SERVICES = [
    {
      id: "tourist",
      name: "Tourist eVisa",
      fee: "₹2,500",
      processing: "3 working days",
      stay: "Up to 30 days",
      entry: "Double entry",
      documents: ["Passport bio page (valid 6+ months)", "Recent passport-size photo"],
    },
    {
      id: "business",
      name: "Business eVisa",
      fee: "₹4,000",
      processing: "2 working days",
      stay: "Up to 15 days",
      entry: "Triple entry",
      documents: ["Passport bio page (valid 6+ months)", "Invitation letter from the host company"],
    },
    {
      id: "medical",
      name: "Medical eVisa",
      fee: "₹1,500",
      processing: "5 working days",
      stay: "Up to 60 days",
      entry: "Triple entry",
      documents: ["Passport bio page (valid 6+ months)", "Appointment letter from a listed hospital", "Proof of funds"],
    },
  ];

  static POLICIES = [
    { title: "Passport validity", body: "Your passport must be valid for at least six months from your intended travel date." },
    { title: "Processing time", body: "Tourist eVisa 3 working days, Business eVisa 2 working days, Medical eVisa 5 working days. Weekends and public holidays are not working days." },
    { title: "Fees", body: "Tourist ₹2,500, Business ₹4,000, Medical ₹1,500. This demo portal collects no payment." },
    { title: "Travel date", body: "The intended travel date must be today or later. Apply at least 7 days before you travel." },
    { title: "Refunds", body: "Fees are non-refundable once an application is submitted. In this demo nothing is charged." },
    { title: "Demo notice", body: "This is a demonstration portal. All services, fees, reference numbers and statuses are synthetic. No real visa is issued and no government body is involved." },
  ];

  // Synthetic records exist so that tracking works out of the box. Everything is demo data.
  static SEED_APPLICATIONS = {
    "VS-7K2M9Q": { surname: "MENON", serviceId: "tourist", fullName: "Ananya Menon", travelDate: "2027-01-20", status: "Approved", note: "eVisa granted. Print the approval and carry it with your passport." },
    "VS-3H8P4D": { surname: "RAO", serviceId: "business", fullName: "Kiran Rao", travelDate: "2027-02-03", status: "Under review", note: "Invitation letter received. Decision within 2 working days." },
  };

  static REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  static DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
  static EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  static PASSPORT_PATTERN = /^[A-Z0-9]{6,12}$/;

  /** The one page object. Set when the page loads in a browser. */
  static page = null;

  constructor(doc = null) {
    this.doc = doc;
    this.reset();
  }

  /** Return the page to its first-load state. Used by tests and the "Reset demo" button. */
  reset() {
    this.draft = Object.fromEntries(FIELD_ORDER.map((field) => [field, ""]));
    this.version = 0;
    this.applications = structuredClone(App.SEED_APPLICATIONS);
    this.latest = null;
  }

  // ---------------------------------------------------------------- static helpers

  /** Today's date in the visitor's local timezone, as YYYY-MM-DD. */
  static today(now = new Date()) {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  /** Days from one YYYY-MM-DD date to another (b - a). */
  static daysBetween(from, to) {
    const start = Date.parse(`${from}T00:00:00Z`);
    const end = Date.parse(`${to}T00:00:00Z`);
    return Math.round((end - start) / 86400000);
  }

  /** A refusal result. Nothing changes when an operation returns this. */
  static refusal(reason, field = null) {
    return { ok: false, reason, field };
  }

  /** Look up a service by id. */
  static service(id) {
    return App.SERVICES.find((service) => service.id === id) ?? null;
  }

  /** Turn raw input into the canonical value stored for a field. */
  static normalize(field, raw) {
    const value = String(raw ?? "").trim();
    if (field === "serviceId") return value.toLowerCase();
    if (field === "passportNumber") return value.toUpperCase().replace(/[\s-]/g, "");
    if (field === "surname" || field === "fullName" || field === "nationality") {
      return value.replace(/\s+/g, " ");
    }
    return value;
  }

  /** The full display label for a field, with its hint. */
  static fieldLabel(field) {
    const hint = field === "travelDate" ? " (YYYY-MM-DD)" : field === "serviceId" ? " (tourist, business or medical)" : "";
    return `${FIELD_LABELS[field]}${hint}`;
  }

  /**
   * Validate one field's raw value.
   *
   * :return: The normalized value, or {ok: false, reason, field}.
   */
  static validateField(field, raw, today = App.today()) {
    const value = App.normalize(field, raw);
    if (value === "") {
      return App.refusal(`${App.fieldLabel(field)} is required.`, field);
    }
    if (field === "serviceId" && !App.service(value)) {
      return App.refusal(`Service must be tourist, business or medical. Got "${value}".`, field);
    }
    if (field === "fullName" && value.length < 3) {
      return App.refusal("Full name (as on passport) must be at least 3 characters.", field);
    }
    if (field === "fullName" && !value.includes(" ")) {
      return App.refusal("Full name (as on passport) needs at least two words, as printed on the passport.", field);
    }
    if (field === "surname" && !/^[A-Za-z][A-Za-z' -]+$/.test(value)) {
      return App.refusal("Surname must be letters only, as printed on the passport.", field);
    }
    if (field === "nationality" && !/^[A-Za-z][A-Za-z' -]+$/.test(value)) {
      return App.refusal("Nationality must be letters only, for example Indian.", field);
    }
    if (field === "passportNumber" && !App.PASSPORT_PATTERN.test(value)) {
      return App.refusal("Passport number must be 6 to 12 letters and digits, for example M1234567.", field);
    }
    if (field === "travelDate") {
      if (!App.DATE_PATTERN.test(value) || !App.isRealDate(value)) {
        return App.refusal("Travel date must be a real date written as YYYY-MM-DD, for example 2027-03-12.", field);
      }
      if (value < today) {
        return App.refusal(`Travel date ${value} is in the past. Today is ${today}. Pick today or a later date.`, field);
      }
    }
    if (field === "email" && !App.EMAIL_PATTERN.test(value)) {
      return App.refusal("Email address does not look valid. Use a form like name@example.com.", field);
    }
    return { ok: true, value };
  }

  // ---------------------------------------------------------------- read operations

  /** Everything the agent needs to answer about the portal, as plain JSON data. */
  getState() {
    const today = App.today();
    const missingFields = FIELD_ORDER.filter((field) => this.draft[field] === "");
    return {
      site: "Visa Sahayak demo citizen services portal (eVisa). Demo only: synthetic data, no real visas.",
      today,
      services: App.SERVICES,
      policies: App.POLICIES,
      draft: { ...this.draft },
      draftVersion: this.version,
      missingFields,
      readyToSubmit: missingFields.length === 0,
      fieldLabels: FIELD_LABELS,
      fieldOrder: FIELD_ORDER,
      sampleReferences: Object.keys(App.SEED_APPLICATIONS),
      latestApplication: this.latest,
      note: "Applications submitted in this browser tab only. Nothing is sent to a server and nothing is charged.",
    };
  }

  /** Read the page's visible facts: label, text and links of the main sections. */
  pageFacts() {
    const scope = this.doc ?? (typeof document !== "undefined" ? document : null);
    if (!scope) return [];
    return Array.from(scope.querySelectorAll("[data-fact]")).map((element) => ({
      id: element.getAttribute("data-fact"),
      text: element.textContent.replace(/\s+/g, " ").trim(),
      links: Array.from(element.querySelectorAll("a[href]")).map((link) => ({
        text: link.textContent.trim(),
        href: link.getAttribute("href"),
      })),
    }));
  }

  /** Search the services and policies. Words in the query are matched in any order. */
  searchServices(query) {
    const text = String(query ?? "").toLowerCase().trim();
    if (text === "") {
      return { ok: true, services: App.SERVICES, policies: App.POLICIES, matches: "All services and policies." };
    }
    const words = text.split(/\s+/);
    const matches = (value) => {
      const haystack = value.toLowerCase();
      return words.every((word) => haystack.includes(word));
    };
    const services = App.SERVICES.filter((service) => matches([
      service.id, service.name, service.fee, service.processing, service.stay, service.entry, ...service.documents,
    ].join(" ")));
    const policies = App.POLICIES.filter((policy) => matches(`${policy.title} ${policy.body}`));
    const result = { ok: true, query: text, services, policies };
    if (services.length === 0 && policies.length === 0) {
      return { ok: true, query: text, services: [], policies: [], matches: "Nothing matched. The portal covers tourist, business and medical eVisas, fees, processing times, documents, travel dates and refunds." };
    }
    return result;
  }

  /** Check the draft and a set of arguments without changing anything. */
  checkSubmission(args = {}) {
    if (args.expectedVersion !== undefined && args.expectedVersion !== this.version) {
      return App.refusal(
        `The application form changed since it was read (form is at version ${this.version}, the request expected ${args.expectedVersion}). Read the form again and retry.`,
        "expectedVersion",
      );
    }
    const today = App.today();
    const merged = { ...this.draft };
    for (const field of FIELD_ORDER) {
      if (args[field] !== undefined && args[field] !== null && String(args[field]).trim() !== "") {
        const checked = App.validateField(field, args[field], today);
        if (!checked.ok) {
          return checked;
        }
        merged[field] = checked.value;
      }
    }
    // The page's own form sends every field, so validate what is in the merged result.
    for (const field of FIELD_ORDER) {
      const checked = App.validateField(field, merged[field], today);
      if (!checked.ok) {
        return checked;
      }
      merged[field] = checked.value;
    }
    const service = App.service(merged.serviceId);
    const daysAhead = App.daysBetween(today, merged.travelDate);
    if (daysAhead < 7) {
      const detail = daysAhead < 0 ? `${-daysAhead} days ago` : `only ${daysAhead} day${daysAhead === 1 ? "" : "s"} from today`;
      return {
        ok: false,
        field: "travelDate",
        reason: `Travel date ${merged.travelDate} is too soon: it is ${detail}, and applications need at least 7 days before travel (today is ${today}). The earliest accepted date is ${App.addDays(today, 7)}.`,
      };
    }
    // Refuse a travel date so far out that it is almost certainly a typo.
    if (daysAhead > 3650) {
      return { ok: false, field: "travelDate", reason: `Travel date ${merged.travelDate} is more than 10 years away. Check the year.` };
    }
    return {
      ok: true,
      ...merged,
      serviceName: service.name,
      fee: service.fee,
      processing: service.processing,
      daysAhead,
    };
  }

  static addDays(date, days) {
    const time = Date.parse(`${date}T00:00:00Z`) + days * 86400000;
    return new Date(time).toISOString().slice(0, 10);
  }

  /** True when YYYY-MM-DD names a real calendar date (rejects 2027-02-30 and month 13). */
  static isRealDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  static newReference(applications) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let code = "";
      for (let index = 0; index < 6; index += 1) {
        code += App.REF_ALPHABET[Math.floor(Math.random() * App.REF_ALPHABET.length)];
      }
      const reference = `VS-${code}`;
      if (!Object.hasOwn(applications, reference)) return reference;
    }
    throw new Error("Could not create a unique reference");
  }

  // ---------------------------------------------------------------- write operations

  /**
   * Fill one or more application form fields. Only valid values are stored.
   *
   * :param patch: Object of field -> value.
   * :return: The draft, or a refusal naming the first bad field.
   */
  fillApplicationForm(patch) {
    if (patch === null || typeof patch !== "object" || Array.isArray(patch)) {
      return App.refusal("Send an object of form fields to fill.", null);
    }
    const entries = Object.entries(patch);
    if (entries.length === 0) {
      return App.refusal("Name at least one form field to fill.", null);
    }
    const today = App.today();
    const changes = {};
    for (const [field, raw] of entries) {
      if (!FIELD_ORDER.includes(field)) {
        return App.refusal(`Unknown form field "${field}". Valid fields: ${FIELD_ORDER.join(", ")}.`, field);
      }
      const checked = App.validateField(field, raw, today);
      if (!checked.ok) return checked;
      changes[field] = checked.value;
    }
    // Validate everything before changing anything.
    Object.assign(this.draft, changes);
    this.version += 1;
    this.renderForm();
    return {
      ok: true,
      draft: { ...this.draft },
      draftVersion: this.version,
      missingFields: FIELD_ORDER.filter((field) => this.draft[field] === ""),
      filled: Object.keys(changes),
    };
  }

  /** Clear the form draft (the submitted applications stay). */
  clearApplicationForm() {
    this.draft = Object.fromEntries(FIELD_ORDER.map((field) => [field, ""]));
    this.version += 1;
    this.renderForm();
    return { ok: true, draft: { ...this.draft }, draftVersion: this.version };
  }

  /**
   * Submit the application. Irreversible in this demo: the record cannot be edited or
   * removed after this call. The runtime asks the visitor to confirm before calling it.
   */
  submitApplication(args = {}) {
    const check = this.checkSubmission(args);
    if (!check.ok) return check;
    const reference = App.newReference(this.applications);
    this.draft = Object.fromEntries(FIELD_ORDER.map((field) => [field, check[field]]));
    this.version += 1;
    const record = {
      reference,
      status: "Under review",
      serviceId: check.serviceId,
      serviceName: check.serviceName,
      fullName: check.fullName,
      surname: check.surname,
      passportNumber: check.passportNumber,
      nationality: check.nationality,
      travelDate: check.travelDate,
      email: check.email,
      fee: check.fee,
      processing: check.processing,
      submittedOn: App.today(),
      note: "Demo application. Nothing was sent to a server and no fee was charged. Keep the reference and surname to track it.",
    };
    this.applications[reference] = record;
    this.latest = record;
    this.renderForm();
    this.renderReceipt();
    return {
      ok: true,
      reference,
      status: record.status,
      service: record.serviceName,
      applicant: `${record.fullName} (surname ${record.surname})`,
      travelDate: record.travelDate,
      processing: record.processing,
      message: `Demo application ${reference} submitted and is under review. No real visa was issued and no fee was charged.`,
      receipt: record,
    };
  }

  /**
   * Look up an application by reference and surname. Read-only.
   */
  checkApplicationStatus(args = {}) {
    const reference = String(args.reference ?? "").trim().toUpperCase();
    const surname = String(args.surname ?? "").trim().toUpperCase();
    if (reference === "" || surname === "") {
      return App.refusal("Both reference and surname are required, for example VS-7K2M9Q and Menon.");
    }
    const record = this.applications[reference];
    if (!record) {
      return App.refusal(`No application found with reference ${reference}. References look like VS-7K2M9Q.`, "reference");
    }
    if (record.surname.toUpperCase() !== surname) {
      return App.refusal(`The surname does not match the application ${reference}.`, "surname");
    }
    return {
      ok: true,
      reference,
      surname: record.surname,
      service: record.serviceName ?? App.service(record.serviceId)?.name ?? record.serviceId,
      applicant: record.fullName,
      travelDate: record.travelDate,
      submittedOn: record.submittedOn ?? "Before this session",
      status: record.status,
      note: record.note,
      demo: true,
    };
  }

  // ---------------------------------------------------------------- page wiring

  /** Wire the page's own buttons and forms. Runs once in the browser. */
  start() {
    const doc = this.doc;
    if (!doc) return;

    const servicesList = doc.querySelector("#services-list");
    if (servicesList) {
      servicesList.replaceChildren(...App.SERVICES.map((service) => {
        const card = doc.createElement("article");
        card.className = "card service-card";
        card.setAttribute("data-service", service.id);
        const title = doc.createElement("h3");
        title.textContent = service.name;
        const fee = doc.createElement("p");
        fee.className = "fee";
        fee.textContent = `${service.fee} · ${service.processing} · ${service.stay}`;
        const entry = doc.createElement("p");
        entry.className = "muted";
        entry.textContent = `${service.entry} · Documents: ${service.documents.join("; ")}`;
        card.append(title, fee, entry);
        return card;
      }));
    }

    const policiesList = doc.querySelector("#policies-list");
    if (policiesList) {
      policiesList.replaceChildren(...App.POLICIES.map((policy) => {
        const item = doc.createElement("div");
        item.className = "policy";
        const title = doc.createElement("h3");
        title.textContent = policy.title;
        const body = doc.createElement("p");
        body.textContent = policy.body;
        item.append(title, body);
        return item;
      }));
    }

    const form = doc.querySelector("#app-form");
    if (form) {
      form.addEventListener("submit", (event) => this.onFormSubmit(event));
      form.addEventListener("input", (event) => this.onFormInput(event));
      form.addEventListener("change", (event) => this.onFormInput(event));
    }
    const clearButton = doc.querySelector("#clear-form");
    if (clearButton) {
      clearButton.addEventListener("click", () => {
        this.clearApplicationForm();
        this.showFormMessage("Form cleared.", true);
      });
    }
    const trackForm = doc.querySelector("#track-form");
    if (trackForm) {
      trackForm.addEventListener("submit", (event) => this.onTrackSubmit(event));
    }

    this.renderForm();
    this.renderReceipt();
  }

  onFormInput(event) {
    const name = event.target?.name;
    if (!FIELD_ORDER.includes(name)) return;
    const checked = App.validateField(name, event.target.value);
    if (checked.ok) {
      this.draft[name] = checked.value;
      this.version += 1;
    }
    this.showFieldError(name, checked.ok ? "" : checked.reason);
    this.renderBadge();
  }

  onFormSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.target);
    const values = {};
    for (const field of FIELD_ORDER) {
      values[field] = String(data.get(field) ?? "");
    }
    const result = this.submitApplication({ ...values, expectedVersion: this.version });
    if (!result.ok) {
      this.showFormMessage(result.reason, result.field !== null);
      this.showFieldError(result.field, result.reason);
      this.renderBadge();
      return;
    }
    this.showFormMessage(result.message, true);
    event.target.reset();
    this.renderForm();
  }

  onTrackSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.target);
    const result = this.checkApplicationStatus({
      reference: String(data.get("reference") ?? ""),
      surname: String(data.get("surname") ?? ""),
    });
    const output = this.doc.querySelector("#track-result");
    if (!output) return;
    if (!result.ok) {
      output.textContent = result.reason;
      output.className = "track-result track-error";
      return;
    }
    output.className = "track-result track-ok";
    output.textContent = `${result.reference} · ${result.service} · ${result.applicant} · travel ${result.travelDate} · status: ${result.status}. ${result.note}`;
  }

  renderForm() {
    const doc = this.doc;
    if (!doc) return;
    for (const field of FIELD_ORDER) {
      const input = doc.getElementById(`f-${field}`);
      if (input && input.value !== this.draft[field]) {
        input.value = this.draft[field];
      }
    }
    this.renderBadge();
  }

  renderBadge() {
    const doc = this.doc;
    if (!doc) return;
    const badge = doc.querySelector("#draft-badge");
    if (!badge) return;
    const missing = FIELD_ORDER.filter((field) => this.draft[field] === "");
    badge.textContent = missing.length === 0
      ? `Form ready to submit (version ${this.version})`
      : `Form version ${this.version} · ${missing.length} field${missing.length === 1 ? "" : "s"} still empty`;
  }

  renderReceipt() {
    const doc = this.doc;
    if (!doc) return;
    const receipt = doc.querySelector("#receipt");
    if (!receipt) return;
    if (!this.latest) {
      receipt.hidden = true;
      receipt.replaceChildren();
      return;
    }
    const record = this.latest;
    receipt.hidden = false;
    receipt.replaceChildren();
    const heading = doc.createElement("h3");
    heading.textContent = "Demo application submitted";
    const reference = doc.createElement("p");
    reference.className = "receipt-reference";
    reference.textContent = `Reference: ${record.reference}`;
    const status = doc.createElement("p");
    status.textContent = `Status: ${record.status} · Service: ${record.serviceName} · Fee: ${record.fee} (not charged)`;
    const applicant = doc.createElement("p");
    applicant.textContent = `Applicant: ${record.fullName} (surname ${record.surname}) · Passport: ${record.passportNumber} · Nationality: ${record.nationality} · Travel date: ${record.travelDate}`;
    const note = doc.createElement("p");
    note.className = "muted";
    note.textContent = `${record.note} To track it, use reference ${record.reference} and surname ${record.surname}.`;
    receipt.append(heading, reference, status, applicant, note);
  }

  showFormMessage(text, ok) {
    const message = this.doc?.querySelector("#form-message");
    if (!message) return;
    message.textContent = text;
    message.className = ok ? "form-message form-ok" : "form-message form-error";
    message.hidden = !text;
  }

  showFieldError(field, text) {
    if (!field) return;
    const error = this.doc?.getElementById(`err-${field}`);
    if (!error) return;
    error.textContent = text;
    error.hidden = !text;
  }
}

// Boot on the page. Skipped in Node, where tests construct App directly.
if (typeof document !== "undefined" && document.querySelector("#services-list")) {
  App.page = new App(document);
  App.page.start();
}

// Same-origin tools (the AgentReady Inspector page) use the live page object and its
// rules instead of reimplementing them. The page's own buttons use the same object.
if (typeof window !== "undefined") {
  window.VisaSahayakApp = { App, page: App.page ?? null };
}
