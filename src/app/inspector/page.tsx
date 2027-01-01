"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// The Inspector drives the live Visa Sahayak demo portal in the iframe on this page.
// It reads the site's published agent files, then calls the same page-object methods
// that the site's own website_* actions wrap. Every step is shown in the trace.

type JsonObject = Record<string, unknown>;

type TraceKind =
  | "discover"
  | "connected"
  | "read"
  | "write"
  | "irreversible"
  | "result"
  | "refused"
  | "cancelled"
  | "waiting";

type TraceStep = {
  id: number;
  kind: TraceKind;
  title: string;
  detail?: string;
};

type ChatMessage = {
  id: number;
  role: "agent" | "user";
  text: string;
};

type ActionEffect = "read" | "write" | "irreversible" | "unknown";

type Discovered = {
  brand: string;
  networkName: string;
  frontMan: string;
  routerHost: string;
  agents: { name: string; tools: string[] }[];
  actions: { name: string; effect: ActionEffect }[];
  checks: { label: string; detail: string; ok: boolean }[];
};

type ServiceInfo = {
  id: string;
  name: string;
  fee: string;
  processing: string;
};

type DemoState = {
  today: string;
  draft: Record<string, string>;
  draftVersion: number;
  missingFields: string[];
  sampleReferences: string[];
  services: ServiceInfo[];
};

type SearchResult = {
  ok: boolean;
  services: ServiceInfo[];
  policies: { title: string; body: string }[];
  matches?: string;
};

type StatusResult = {
  ok: boolean;
  reason?: string;
  reference?: string;
  surname?: string;
  service?: string;
  applicant?: string;
  travelDate?: string;
  submittedOn?: string;
  status?: string;
  note?: string;
};

type FillResult = {
  ok: boolean;
  reason?: string;
  field?: string;
  draft?: Record<string, string>;
  draftVersion?: number;
  missingFields?: string[];
  filled?: string[];
};

type SubmitResult = {
  ok: boolean;
  reason?: string;
  field?: string;
  reference?: string;
  status?: string;
  service?: string;
  applicant?: string;
  travelDate?: string;
  message?: string;
};

type DemoPage = {
  getState(): DemoState;
  searchServices(query: string): SearchResult;
  checkApplicationStatus(args: { reference: string; surname: string }): StatusResult;
  fillApplicationForm(patch: Record<string, string>): FillResult;
  submitApplication(args: Record<string, unknown>): SubmitResult;
};

type PendingConfirm = {
  args: Record<string, unknown>;
  serviceName: string;
  fee: string;
  processing: string;
  rows: { label: string; value: string }[];
};

type TaskId = "track" | "search" | "fill" | "submit";

type IframeWindow = Window & {
  VisaSahayakApp?: { page?: DemoPage | null };
};

const SAMPLE_PROFILE = {
  fullName: "Ananya Menon",
  surname: "Menon",
  passportNumber: "M1234567",
  nationality: "Indian",
  email: "ananya@example.com",
};

const FIELD_LABELS: Record<string, string> = {
  serviceId: "eVisa type",
  fullName: "Full name",
  surname: "Surname",
  passportNumber: "Passport number",
  nationality: "Nationality",
  travelDate: "Travel date",
  email: "Email",
};

const TASKS: {
  id: TaskId;
  title: string;
  effect: ActionEffect;
  body: string;
}[] = [
  {
    id: "track",
    title: "Track an application",
    effect: "read",
    body: "Look up reference VS-7K2M9Q for surname Menon and show the page's own Track result.",
  },
  {
    id: "search",
    title: "Find the Medical eVisa",
    effect: "read",
    body: "Search the services for medical and report the fee and processing time.",
  },
  {
    id: "fill",
    title: "Fill the application form",
    effect: "write",
    body: "Put Ananya Menon's Tourist eVisa details into the visible form. Nothing is submitted.",
  },
  {
    id: "submit",
    title: "Fill and submit an application",
    effect: "irreversible",
    body: "Same details, then the Inspector stops and asks you before filing the demo application.",
  },
];

const KIND_STYLE: Record<TraceKind, { label: string; badge: string; dot: string }> = {
  discover: { label: "DISCOVERY", badge: "bg-zinc-100 text-zinc-700", dot: "bg-zinc-400" },
  connected: { label: "CONNECTED", badge: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
  read: { label: "READ", badge: "bg-blue-100 text-blue-800", dot: "bg-blue-500" },
  write: { label: "WRITE", badge: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  irreversible: { label: "IRREVERSIBLE", badge: "bg-rose-100 text-rose-800", dot: "bg-rose-500" },
  result: { label: "RESULT", badge: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
  refused: { label: "REFUSED", badge: "bg-orange-100 text-orange-800", dot: "bg-orange-500" },
  cancelled: { label: "CANCELLED", badge: "bg-zinc-200 text-zinc-700", dot: "bg-zinc-500" },
  waiting: { label: "WAITING", badge: "bg-purple-100 text-purple-800", dot: "bg-purple-500" },
};

const EFFECT_BADGE: Record<ActionEffect, string> = {
  read: "bg-blue-100 text-blue-800",
  write: "bg-amber-100 text-amber-800",
  irreversible: "bg-rose-100 text-rose-800",
  unknown: "bg-zinc-100 text-zinc-700",
};

function asRecord(value: unknown): JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asStringRecord(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(asRecord(value))) {
    if (typeof item === "string") {
      out[key] = item;
    }
  }
  return out;
}

function parseServices(value: unknown): ServiceInfo[] {
  return asArray(value).map((item) => {
    const record = asRecord(item);
    return {
      id: asString(record.id),
      name: asString(record.name, asString(record.id, "Service")),
      fee: asString(record.fee),
      processing: asString(record.processing),
    };
  });
}

function parseState(raw: unknown): DemoState {
  const record = asRecord(raw);
  return {
    today: asString(record.today),
    draft: asStringRecord(record.draft),
    draftVersion: asNumber(record.draftVersion),
    missingFields: asArray(record.missingFields).filter(
      (item): item is string => typeof item === "string",
    ),
    sampleReferences: asArray(record.sampleReferences).filter(
      (item): item is string => typeof item === "string",
    ),
    services: parseServices(record.services),
  };
}

function addDays(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`) + days * 86400000;
  if (!Number.isFinite(time)) {
    return date;
  }
  return new Date(time).toISOString().slice(0, 10);
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function shortJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function InspectorPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const nextId = useRef(1);
  const startedDiscovery = useRef(false);
  const announcedConnected = useRef(false);

  const [iframeReady, setIframeReady] = useState(false);
  const [discovery, setDiscovery] = useState<Discovered | null>(null);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [trace, setTrace] = useState<TraceStep[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: "agent",
      text: "Hi. I'm the Agent Inspector. Pick a task and I'll read the live site's agent files, call the same website_* actions its assistant uses, and show every step. Nothing irreversible runs without your confirmation.",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [activeTask, setActiveTask] = useState<TaskId | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const pushTrace = useCallback((step: Omit<TraceStep, "id">) => {
    const id = nextId.current;
    nextId.current += 1;
    setTrace((current) => [...current, { ...step, id }]);
  }, []);

  const pushMessage = useCallback((role: ChatMessage["role"], text: string) => {
    const id = nextId.current;
    nextId.current += 1;
    setMessages((current) => [...current, { id, role, text }]);
  }, []);

  const getDemoPage = useCallback((): DemoPage | null => {
    const win = iframeRef.current?.contentWindow as IframeWindow | null;
    return win?.VisaSahayakApp?.page ?? null;
  }, []);

  // Discover the agent layer from the demo site's own published files.
  useEffect(() => {
    if (startedDiscovery.current) {
      return;
    }
    startedDiscovery.current = true;

    (async () => {
      try {
        const manifestUrl = new URL("/demo/agent-manifest.json", window.location.origin).toString();
        pushTrace({
          kind: "discover",
          title: "Fetching agent-manifest.json",
          detail: manifestUrl,
        });
        const manifestResponse = await fetch(manifestUrl, { cache: "no-store" });
        if (!manifestResponse.ok) {
          throw new Error(`agent-manifest.json answered HTTP ${manifestResponse.status}`);
        }
        const manifest = asRecord(await manifestResponse.json());
        const networks = asArray(manifest.networks);
        const entry = asRecord(networks[0]);
        const networkName = asString(entry.name, "unknown");
        const frontMan = asString(entry.front_man, "unknown");
        const hoconHref = asString(entry.hocon);
        const router = asRecord(manifest.llm_router);
        const routerBase = asString(router.byok_router, asString(router.base_url));
        const routerHost = routerBase ? new URL(routerBase).host : "not named";
        const brand = asString(manifest.brand, networkName);

        const networkUrl = new URL(hoconHref, manifestUrl).toString();
        const networkResponse = await fetch(networkUrl, { cache: "no-store" });
        if (!networkResponse.ok) {
          throw new Error(`${networkName}.network.json answered HTTP ${networkResponse.status}`);
        }
        const network = asRecord(await networkResponse.json());
        const agents = asArray(network.tools)
          .map((item) => asRecord(item))
          .filter((item) => typeof item.instructions === "string")
          .map((item) => ({
            name: asString(item.name, "agent"),
            tools: asArray(item.tools).filter((tool): tool is string => typeof tool === "string"),
          }));
        const websiteTools = asArray(network.tools)
          .map((item) => asRecord(item))
          .filter((item) => asString(item.toolbox) !== "")
          .map((item) => asString(item.name));

        pushTrace({
          kind: "discover",
          title: `Resolved ${networkName}.network.json`,
          detail: `${agents.length} agents · front_man: ${frontMan} · ${websiteTools.length} website_* tools · router: ${routerHost}`,
        });

        const actionsInfo = asRecord(manifest.actions);
        const moduleHref = asString(actionsInfo.module);
        const actionNames = asArray(actionsInfo.agentTools).filter(
          (item): item is string => typeof item === "string",
        );
        const actionUrl = new URL(moduleHref, manifestUrl).toString();
        const actionsResponse = await fetch(actionUrl, { cache: "no-store" });
        if (!actionsResponse.ok) {
          throw new Error(`${moduleHref} answered HTTP ${actionsResponse.status}`);
        }
        const actionsSource = await actionsResponse.text();
        const effectByName = new Map<string, ActionEffect>();
        for (const match of actionsSource.matchAll(
          /name:\s*"([A-Za-z0-9_]+)"[\s\S]{0,900}?effect:\s*"(read|write|irreversible)"/g,
        )) {
          effectByName.set(match[1], match[2] as ActionEffect);
        }
        const actions = actionNames.map((name) => ({
          name,
          effect: effectByName.get(name) ?? "unknown",
        }));
        const countRead = actions.filter((item) => item.effect === "read").length;
        const countWrite = actions.filter((item) => item.effect === "write").length;
        const countIrreversible = actions.filter((item) => item.effect === "irreversible").length;
        pushTrace({
          kind: "discover",
          title: "Read site-actions.js",
          detail: `${actions.length} actions · ${countRead} read · ${countWrite} write · ${countIrreversible} irreversible`,
        });

        const checks = [
          {
            label: "agent-manifest.json",
            detail: `${brand} · network ${networkName} · router ${routerHost}`,
            ok: true,
          },
          {
            label: `${networkName}.network.json`,
            detail: `${agents.map((agent) => agent.name).join(" → ")} · front ${frontMan}`,
            ok: agents.length > 0 && agents.some((agent) => agent.name === frontMan),
          },
          {
            label: "site-actions.js",
            detail: actionNames.join(", ") || "no agent tools listed",
            ok: actions.length > 0 && effectByName.size > 0,
          },
          {
            label: "Peer policy + BYOK",
            detail: `peers: ${asString(asRecord(manifest.peer_policy).mode, "closed")} · key stays in the browser`,
            ok: routerHost !== "not named",
          },
        ];

        setDiscovery({
          brand,
          networkName,
          frontMan,
          routerHost,
          agents,
          actions,
          checks,
        });
        pushTrace({
          kind: "discover",
          title: "Manifest checks passed",
          detail: checks.every((check) => check.ok)
            ? "The demo site publishes a complete, same-origin agent layer."
            : "Some checks did not pass; see the panel.",
        });
      } catch (error) {
        setDiscoveryError(errorText(error));
        pushTrace({
          kind: "refused",
          title: "Discovery failed",
          detail: errorText(error),
        });
      }
    })();
  }, [pushTrace]);

  // Wait for the live demo page in the iframe to export its page object.
  useEffect(() => {
    const checkReady = () => {
      if (!getDemoPage()) {
        return false;
      }
      setIframeReady(true);
      if (!announcedConnected.current) {
        announcedConnected.current = true;
        pushTrace({
          kind: "connected",
          title: "Connected to the live demo page",
          detail: "The iframe exported its page object (window.VisaSahayakApp.page). Actions call its own methods.",
        });
      }
      return true;
    };

    if (checkReady()) {
      return;
    }
    const interval = window.setInterval(() => {
      if (checkReady()) {
        window.clearInterval(interval);
      }
    }, 300);
    const stop = window.setTimeout(() => window.clearInterval(interval), 25000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stop);
    };
  }, [getDemoPage, pushTrace]);

  function scrollDemoTo(selector: string) {
    const doc = iframeRef.current?.contentDocument;
    const target = doc?.querySelector(selector);
    if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function showTrackOnDemoPage(reference: string, surname: string) {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) {
      return;
    }
    const referenceInput = doc.querySelector<HTMLInputElement>("#track-reference");
    const surnameInput = doc.querySelector<HTMLInputElement>("#track-surname");
    const form = doc.querySelector<HTMLFormElement>("#track-form");
    if (!referenceInput || !surnameInput || !form) {
      return;
    }
    referenceInput.value = reference;
    surnameInput.value = surname;
    form.requestSubmit();
    scrollDemoTo("#track");
  }

  async function runTrack(page: DemoPage) {
    pushMessage("user", "Track application VS-7K2M9Q for surname Menon.");

    const state = parseState(page.getState());
    pushTrace({
      kind: "read",
      title: "Calling website_get_portal_state",
      detail: "Reads the services, policies, current draft and sample reference codes.",
    });
    await pause(250);
    pushTrace({
      kind: "result",
      title: "Portal state read",
      detail: `Today ${state.today} · draft version ${state.draftVersion} · ${state.missingFields.length} empty fields · sample references: ${state.sampleReferences.join(", ") || "none"}`,
    });

    const reference = state.sampleReferences[0] ?? "VS-7K2M9Q";
    const surname = "Menon";
    const args = { reference, surname };
    pushTrace({
      kind: "read",
      title: "Calling website_check_application_status",
      detail: shortJson(args),
    });
    await pause(350);

    const result = page.checkApplicationStatus(args);
    if (!result.ok) {
      pushTrace({
        kind: "refused",
        title: "Application lookup refused",
        detail: result.reason ?? "The site refused the call.",
      });
      pushMessage(
        "agent",
        `The site refused the lookup${result.reason ? `: ${result.reason}` : "."} Nothing changed.`,
      );
      return;
    }

    showTrackOnDemoPage(reference, surname);
    await pause(300);
    pushTrace({
      kind: "result",
      title: "Application found",
      detail: `${result.reference} · ${result.applicant ?? "applicant"} · ${result.service ?? "service"} · status ${result.status ?? "unknown"}`,
    });
    pushMessage(
      "agent",
      `Application ${result.reference} for ${result.applicant ?? "the applicant"} (${result.service ?? "eVisa"}) is ${result.status ?? "in the system"}. Travel date: ${result.travelDate ?? "not shown"}.\n\n${result.note ?? ""}\n\nThe Track form on the page now shows the same result.`.trim(),
    );
  }

  async function runSearch(page: DemoPage) {
    pushMessage("user", "How much is the Medical eVisa and how long does it take?");
    const args = { query: "medical" };
    pushTrace({
      kind: "read",
      title: "Calling website_search_services",
      detail: shortJson(args),
    });
    await pause(350);

    const result = page.searchServices(args.query);
    const first = result.services[0];
    if (!result.ok || !first) {
      pushTrace({
        kind: "refused",
        title: "No matching service",
        detail: result.matches ?? "The search returned no services.",
      });
      pushMessage(
        "agent",
        `The site returned no matching service. ${result.matches ?? "Try another word."}`,
      );
      return;
    }

    scrollDemoTo("#services");
    pushTrace({
      kind: "result",
      title: "Search returned matches",
      detail: `${result.services.length} service(s), ${result.policies.length} policy page(s): ${first.name} · ${first.fee} · ${first.processing}`,
    });
    const policyTitles = result.policies.map((policy) => policy.title).filter(Boolean);
    pushMessage(
      "agent",
      `The ${first.name} costs ${first.fee} and takes ${first.processing}.${policyTitles.length ? ` Related policies: ${policyTitles.join(", ")}.` : ""}\n\nThis answer came from website_search_services on the live page.`,
    );
  }

  async function runFill(page: DemoPage) {
    pushMessage(
      "user",
      "Fill the Tourist eVisa form for Ananya Menon, surname Menon, passport M1234567, Indian, travelling in about a month, ananya@example.com.",
    );
    const state = parseState(page.getState());
    pushTrace({
      kind: "read",
      title: "Calling website_get_portal_state",
      detail: `Draft version ${state.draftVersion} · ${state.missingFields.length} empty fields.`,
    });
    await pause(250);

    const patch = {
      serviceId: "tourist",
      ...SAMPLE_PROFILE,
      travelDate: addDays(state.today, 30),
    };
    pushTrace({
      kind: "write",
      title: "Calling website_fill_application_form",
      detail: shortJson(patch),
    });
    await pause(350);

    const result = page.fillApplicationForm(patch);
    if (!result.ok) {
      pushTrace({
        kind: "refused",
        title: "Form fill refused",
        detail: `${result.field ? `${result.field}: ` : ""}${result.reason ?? "The site refused the values."}`,
      });
      pushMessage(
        "agent",
        `The site refused the form fill, so nothing changed. ${result.reason ?? "Check the values and try again."}`,
      );
      return;
    }

    const missing = result.missingFields ?? [];
    scrollDemoTo("#apply");
    pushTrace({
      kind: "result",
      title: "Form draft updated",
      detail: `Version ${result.draftVersion ?? state.draftVersion + 1} · filled ${(result.filled ?? []).join(", ")} · ${missing.length} fields still empty`,
    });
    pushMessage(
      "agent",
      missing.length === 0
        ? `I filled all ${(result.filled ?? []).length} fields in the Tourist eVisa form (draft version ${result.draftVersion}). The page's own form now shows the details. This was a write action only — nothing was submitted.`
        : `I filled ${(result.filled ?? []).length} fields, but these are still empty: ${missing.join(", ")}. Nothing was submitted.`,
    );
  }

  async function runSubmit(page: DemoPage) {
    pushMessage("user", "Fill and submit my Tourist eVisa application for Ananya Menon.");
    const state = parseState(page.getState());
    pushTrace({
      kind: "read",
      title: "Calling website_get_portal_state",
      detail: `Draft version ${state.draftVersion} · ${state.missingFields.length} empty fields · ready: ${state.missingFields.length === 0 ? "yes" : "no"}`,
    });
    await pause(250);

    let draft = state.draft;
    let version = state.draftVersion;

    if (state.missingFields.length > 0) {
      const patch = {
        serviceId: "tourist",
        ...SAMPLE_PROFILE,
        travelDate: addDays(state.today, 30),
      };
      pushTrace({
        kind: "write",
        title: "Calling website_fill_application_form",
        detail: shortJson(patch),
      });
      await pause(350);
      const filled = page.fillApplicationForm(patch);
      if (!filled.ok || !filled.draft) {
        pushTrace({
          kind: "refused",
          title: "Form fill refused",
          detail: filled.reason ?? "The site refused the values.",
        });
        pushMessage(
          "agent",
          `I could not prepare the form, so I did not ask to submit. ${filled.reason ?? ""}`.trim(),
        );
        return;
      }
      draft = filled.draft;
      version = filled.draftVersion ?? version + 1;
      scrollDemoTo("#apply");
      pushTrace({
        kind: "result",
        title: "Form draft ready",
        detail: `Version ${version} · ${(filled.missingFields ?? []).length} fields still empty · filled ${(filled.filled ?? []).join(", ")}`,
      });
      await pause(250);
    }

    const service = state.services.find((item) => item.id === draft.serviceId);
    const serviceName = service?.name ?? draft.serviceId ?? "eVisa";
    const fee = service?.fee ?? "";
    const processing = service?.processing ?? "";
    const fields = {
      serviceId: draft.serviceId ?? "",
      fullName: draft.fullName ?? "",
      surname: draft.surname ?? "",
      passportNumber: draft.passportNumber ?? "",
      nationality: draft.nationality ?? "",
      travelDate: draft.travelDate ?? "",
      email: draft.email ?? "",
    };
    const args: Record<string, unknown> = { ...fields, expectedVersion: version };
    const rows = [
      { label: FIELD_LABELS.serviceId, value: `${serviceName}${fee ? ` · ${fee}` : ""}` },
      { label: FIELD_LABELS.fullName, value: fields.fullName },
      { label: FIELD_LABELS.surname, value: fields.surname },
      { label: FIELD_LABELS.passportNumber, value: fields.passportNumber },
      { label: FIELD_LABELS.nationality, value: fields.nationality },
      { label: FIELD_LABELS.travelDate, value: fields.travelDate },
      { label: FIELD_LABELS.email, value: fields.email },
    ].map((row) => ({ ...row, value: row.value || "—" }));

    pushTrace({
      kind: "waiting",
      title: "Waiting for visitor confirmation",
      detail:
        "website_submit_application is marked irreversible. The Inspector asks before calling it; on Cancel the action is not called.",
    });
    setPendingConfirm({
      args,
      serviceName,
      fee,
      processing,
      rows,
    });
  }

  async function runTask(task: TaskId) {
    if (busy || pendingConfirm) {
      return;
    }
    const page = getDemoPage();
    if (!page) {
      pushMessage(
        "agent",
        "The demo page is still loading in the frame on the right. Wait a moment and try again.",
      );
      return;
    }
    setBusy(true);
    setActiveTask(task);
    try {
      if (task === "track") {
        await runTrack(page);
      } else if (task === "search") {
        await runSearch(page);
      } else if (task === "fill") {
        await runFill(page);
      } else {
        await runSubmit(page);
      }
    } catch (error) {
      pushTrace({
        kind: "refused",
        title: "Action failed",
        detail: errorText(error),
      });
      pushMessage("agent", `Something went wrong while calling the page: ${errorText(error)}`);
    } finally {
      setBusy(false);
      setActiveTask(null);
    }
  }

  async function confirmSubmit() {
    if (!pendingConfirm || busy) {
      return;
    }
    const page = getDemoPage();
    if (!page) {
      pushMessage("agent", "The demo page is not available right now. Nothing was submitted.");
      return;
    }
    const pending = pendingConfirm;
    setPendingConfirm(null);
    setBusy(true);
    setActiveTask("submit");
    try {
      pushTrace({
        kind: "irreversible",
        title: "Calling website_submit_application",
        detail: shortJson({
          serviceId: pending.args.serviceId,
          fullName: pending.args.fullName,
          surname: pending.args.surname,
          passportNumber: pending.args.passportNumber,
          nationality: pending.args.nationality,
          travelDate: pending.args.travelDate,
          email: pending.args.email,
          expectedVersion: pending.args.expectedVersion,
        }),
      });
      await pause(400);

      const result = page.submitApplication(pending.args);
      if (!result.ok) {
        pushTrace({
          kind: "refused",
          title: "Submission refused",
          detail: `${result.field ? `${result.field}: ` : ""}${result.reason ?? "The site refused the submission."}`,
        });
        pushMessage(
          "agent",
          `The site refused the submission: ${result.reason ?? "no reason given"}. Nothing was filed.`,
        );
        return;
      }

      scrollDemoTo("#receipt");
      await pause(300);
      pushTrace({
        kind: "result",
        title: "Application filed (demo)",
        detail: `Reference ${result.reference ?? "?"} · ${result.status ?? "submitted"} · ${result.service ?? pending.serviceName} · synthetic demo, no real visa, no fee charged`,
      });
      pushMessage(
        "agent",
        `Done. Demo application ${result.reference ?? ""} is ${result.status ?? "submitted"}.\n\n${result.message ?? ""}\n\nKeep the reference and surname to track it: the receipt is now visible on the page.`.trim(),
      );
    } catch (error) {
      pushTrace({
        kind: "refused",
        title: "Submission failed",
        detail: errorText(error),
      });
      pushMessage("agent", `Something went wrong while submitting: ${errorText(error)}`);
    } finally {
      setBusy(false);
      setActiveTask(null);
    }
  }

  function cancelSubmit() {
    if (!pendingConfirm) {
      return;
    }
    setPendingConfirm(null);
    pushTrace({
      kind: "cancelled",
      title: "Visitor declined the irreversible action",
      detail: "website_submit_application was not called. Nothing changed on the page.",
    });
    pushMessage("agent", "Cancelled. Nothing was submitted — the form draft is still in the form.");
  }

  const controlsDisabled = busy || pendingConfirm !== null || !iframeReady;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Agent Inspector</h1>
        <p className="max-w-3xl text-zinc-600">
          Watch an agent discover the live Visa Sahayak demo site, read its published agent layer
          and run real tasks on the page in the frame. Every call goes through the same
          permission-scoped actions the site&apos;s own assistant uses: reads run freely, writes
          update the form draft, and the irreversible submit waits for your confirmation.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-xl border border-zinc-200 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">1 · Discover the site</h2>
              {discovery && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  {discovery.networkName}
                </span>
              )}
            </div>
            {discoveryError && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                Could not discover the site: {discoveryError}
              </p>
            )}
            {!discovery && !discoveryError && (
              <p className="mt-3 text-sm text-zinc-500">Reading agent-manifest.json and the network file...</p>
            )}
            {discovery && (
              <div className="mt-3 space-y-3">
                <ul className="space-y-2">
                  {discovery.checks.map((check) => (
                    <li key={check.label} className="flex gap-2.5 text-sm">
                      <span
                        aria-hidden
                        className={`mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                          check.ok ? "bg-emerald-500" : "bg-red-500"
                        }`}
                      >
                        {check.ok ? "✓" : "!"}
                      </span>
                      <div className="min-w-0">
                        <span className="font-mono text-xs text-zinc-900">{check.label}</span>
                        <p className="break-words text-xs text-zinc-500">{check.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5 border-t border-zinc-100 pt-3">
                  {discovery.actions.map((action) => (
                    <span
                      key={action.name}
                      className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 py-1 pl-2 pr-1 text-[11px] text-zinc-700"
                    >
                      <span className="font-mono">website_{action.name}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${EFFECT_BADGE[action.effect]}`}
                      >
                        {action.effect}
                      </span>
                    </span>
                  ))}
                </div>
                <p className="text-xs text-zinc-500">
                  Agents:{" "}
                  <span className="font-mono text-zinc-700">
                    {discovery.agents.map((agent) => agent.name).join(" → ")}
                  </span>
                </p>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-zinc-200 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">2 · Run a task</h2>
              <span className="text-xs text-zinc-500">
                {iframeReady ? "Live page connected" : "Waiting for the live page..."}
              </span>
            </div>
            <ul className="mt-3 space-y-2">
              {TASKS.map((task) => {
                const running = busy && activeTask === task.id;
                return (
                  <li
                    key={task.id}
                    className="flex flex-col gap-3 rounded-lg border border-zinc-100 bg-zinc-50/60 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-medium text-zinc-900">{task.title}</h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${EFFECT_BADGE[task.effect]}`}
                        >
                          {task.effect}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">{task.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => runTask(task.id)}
                      disabled={controlsDisabled}
                      className="shrink-0 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {running ? "Running..." : "Run"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {pendingConfirm && (
            <section
              role="alertdialog"
              aria-labelledby="confirm-title"
              className="rounded-xl border-2 border-rose-300 bg-rose-50 p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="confirm-title" className="font-semibold text-rose-950">
                  Confirm irreversible action
                </h2>
                <span className="rounded-full bg-rose-200 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-rose-900">
                  website_submit_application
                </span>
              </div>
              <p className="mt-1 text-sm text-rose-900">
                Filing this demo application cannot be undone in the page: the record cannot be
                edited or removed. No real visa is issued and no fee is charged.
              </p>
              <dl className="mt-3 grid gap-x-4 gap-y-1.5 rounded-lg border border-rose-200 bg-white/70 p-3 text-sm sm:grid-cols-2">
                {pendingConfirm.rows.map((row) => (
                  <div key={row.label} className="flex flex-col">
                    <dt className="text-[11px] uppercase tracking-wide text-zinc-500">{row.label}</dt>
                    <dd className="break-words font-medium text-zinc-900">{row.value}</dd>
                  </div>
                ))}
                <div className="flex flex-col">
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-500">Fee (demo)</dt>
                  <dd className="font-medium text-zinc-900">
                    {pendingConfirm.fee || "—"} · {pendingConfirm.processing || "—"}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={confirmSubmit}
                  disabled={busy}
                  className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-50"
                >
                  Confirm and submit
                </button>
                <button
                  type="button"
                  onClick={cancelSubmit}
                  disabled={busy}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                >
                  Cancel — do nothing
                </button>
              </div>
            </section>
          )}

          <section className="rounded-xl border border-zinc-200 p-5">
            <h2 className="font-semibold">3 · What the agent said</h2>
            <ul className="mt-3 space-y-3">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className={`rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-line ${
                    message.role === "user"
                      ? "ml-8 bg-blue-600 text-white"
                      : "mr-4 border border-zinc-200 bg-zinc-50 text-zinc-800"
                  }`}
                >
                  {message.role === "user" && (
                    <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-blue-100">
                      Your task
                    </span>
                  )}
                  {message.text}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-zinc-200 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">4 · Action trace</h2>
              <span className="text-xs text-zinc-500">{trace.length} steps</span>
            </div>
            <ol className="mt-3 space-y-3">
              {trace.map((step) => {
                const style = KIND_STYLE[step.kind];
                return (
                  <li key={step.id} className="flex gap-3">
                    <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${style.badge}`}
                        >
                          {style.label}
                        </span>
                        <span className="text-sm font-medium text-zinc-900">{step.title}</span>
                      </div>
                      {step.detail && (
                        <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md bg-zinc-50 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-zinc-600">
                          {step.detail}
                        </pre>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <section className="min-w-0 self-start rounded-xl border border-zinc-200 bg-zinc-50 p-3 lg:sticky lg:top-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Live demo site</h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  iframeReady ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-600"
                }`}
              >
                <span
                  aria-hidden
                  className={`h-1.5 w-1.5 rounded-full ${iframeReady ? "bg-emerald-500" : "animate-pulse bg-zinc-400"}`}
                />
                {iframeReady ? "Page connected" : "Loading"}
              </span>
            </div>
            <a
              href="/demo/index.html"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-blue-700 underline decoration-blue-200 underline-offset-2 hover:decoration-blue-500"
            >
              Open in a new tab
            </a>
          </div>
          <iframe
            ref={iframeRef}
            src="/demo/index.html"
            title="Visa Sahayak live demo site"
            onLoad={() => {
              window.setTimeout(() => {
                if (getDemoPage()) {
                  setIframeReady(true);
                  if (!announcedConnected.current) {
                    announcedConnected.current = true;
                    pushTrace({
                      kind: "connected",
                      title: "Connected to the live demo page",
                      detail:
                        "The iframe exported its page object (window.VisaSahayakApp.page). Actions call its own methods.",
                    });
                  }
                }
              }, 100);
            }}
            className="h-[70vh] max-h-[820px] min-h-[560px] w-full rounded-lg border border-zinc-200 bg-white"
          />
        </section>
      </div>
    </div>
  );
}
