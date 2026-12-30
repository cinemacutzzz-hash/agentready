// Logic tests for the Visa Sahayak demo portal (public/demo/script.js).
// Run: npm test   (uses the built-in node:test runner, Node 22+)
import test from "node:test";
import assert from "node:assert/strict";
import { App } from "../public/demo/script.js";

function freshPage() {
  return new App(null);
}

test("state lists three services, policies and an empty draft", () => {
  const page = freshPage();
  const state = page.getState();
  assert.equal(state.services.length, 3);
  assert.ok(state.policies.length >= 5);
  assert.equal(state.readyToSubmit, false);
  assert.deepEqual(state.missingFields, state.fieldOrder);
});

test("search matches services and policies by keyword", () => {
  const page = freshPage();
  assert.equal(page.searchServices("medical").services.length, 1);
  assert.equal(page.searchServices("medical").services[0].id, "medical");
  assert.ok(page.searchServices("refund").policies.length >= 1);
  assert.equal(page.searchServices("zzzqqq").services.length, 0);
});

test("tracking a seed application works and wrong surname is refused", () => {
  const page = freshPage();
  const ok = page.checkApplicationStatus({ reference: "vs-7k2m9q", surname: "menon" });
  assert.equal(ok.ok, true);
  assert.equal(ok.status, "Approved");
  const bad = page.checkApplicationStatus({ reference: "VS-7K2M9Q", surname: "Rao" });
  assert.equal(bad.ok, false);
});

test("fill stores valid fields, normalizes, and reports what is missing", () => {
  const page = freshPage();
  const result = page.fillApplicationForm({
    fullName: "Ananya Menon",
    surname: "Menon",
    passportNumber: "m1234567",
    nationality: "Indian",
    email: "ananya@example.com",
  });
  assert.equal(result.ok, true);
  assert.equal(result.draft.passportNumber, "M1234567");
  assert.deepEqual(result.missingFields, ["serviceId", "travelDate"]);
  assert.equal(result.draftVersion, 1);
});

test("a refused fill changes nothing", () => {
  const page = freshPage();
  page.fillApplicationForm({ fullName: "Ananya Menon" });
  const before = JSON.stringify(page.getState().draft);
  const result = page.fillApplicationForm({ surname: "Menon", travelDate: "not-a-date" });
  assert.equal(result.ok, false);
  assert.equal(result.field, "travelDate");
  assert.equal(JSON.stringify(page.getState().draft), before);
  assert.equal(page.version, 1);
});

test("validation rules reject bad values and accept good ones", () => {
  const today = App.today();
  assert.equal(App.validateField("passportNumber", "AB").ok, false);
  assert.equal(App.validateField("passportNumber", "m-123 4567").value, "M1234567");
  assert.equal(App.validateField("email", "nope").ok, false);
  assert.equal(App.validateField("surname", "Menon2").ok, false);
  assert.equal(App.validateField("travelDate", "2027-02-30").ok, false);
  assert.equal(App.validateField("serviceId", "student").ok, false);
  assert.equal(App.validateField("travelDate", App.addDays(today, 7), today).ok, true);
  assert.equal(App.validateField("travelDate", App.addDays(today, -1), today).ok, false);
});

test("travel date too soon is refused with the earliest accepted date", () => {
  const page = freshPage();
  const today = App.today();
  const result = page.submitApplication({
    serviceId: "tourist",
    fullName: "Ananya Menon",
    surname: "Menon",
    passportNumber: "M1234567",
    nationality: "Indian",
    travelDate: App.addDays(today, 3),
    email: "ananya@example.com",
  });
  assert.equal(result.ok, false);
  assert.equal(result.field, "travelDate");
  assert.ok(result.reason.includes(App.addDays(today, 7)));
  assert.equal(page.latest, null);
});

test("stale expectedVersion is refused", () => {
  const page = freshPage();
  page.fillApplicationForm({
    serviceId: "tourist",
    fullName: "Ananya Menon",
    surname: "Menon",
    passportNumber: "M1234567",
    nationality: "Indian",
    travelDate: App.addDays(App.today(), 30),
    email: "ananya@example.com",
  });
  const merged = { ...page.getState().draft };
  const result = page.submitApplication({ ...merged, expectedVersion: 0 });
  assert.equal(result.ok, false);
  assert.equal(result.field, "expectedVersion");
  assert.equal(page.latest, null);
});

test("submit returns a reference, tracks, and uses the draft", () => {
  const page = freshPage();
  page.fillApplicationForm({
    serviceId: "tourist",
    fullName: "Ananya Menon",
    surname: "Menon",
    passportNumber: "M1234567",
    nationality: "Indian",
    travelDate: App.addDays(App.today(), 30),
    email: "ananya@example.com",
  });
  const submitted = page.submitApplication({ expectedVersion: page.version });
  assert.equal(submitted.ok, true);
  assert.match(submitted.reference, /^VS-[A-Z2-9]{6}$/);
  assert.equal(submitted.status, "Under review");
  const tracked = page.checkApplicationStatus({ reference: submitted.reference, surname: "MENON" });
  assert.equal(tracked.ok, true);
  assert.equal(tracked.status, "Under review");
  assert.equal(page.latest.reference, submitted.reference);
});

test("submit with missing fields is refused", () => {
  const page = freshPage();
  const result = page.submitApplication({ fullName: "Ananya Menon" });
  assert.equal(result.ok, false);
  assert.ok(result.reason.includes("required"));
  assert.equal(page.latest, null);
});
