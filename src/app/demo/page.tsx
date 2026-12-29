const services = [
  {
    title: "Apply for a tourist eVisa",
    body: "Submit your details and travel dates. Get a decision by email.",
  },
  {
    title: "Track an application",
    body: "Check the status of an eVisa application with your reference number.",
  },
  {
    title: "Book a visa appointment",
    body: "Pick a centre and a slot for document verification.",
  },
];

export default function DemoPage() {
  return (
    <div className="space-y-10">
      <p className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Demo site. This citizen services portal will be wired to its generated
        agent layer, so the Inspector agent can discover it and act on it.
      </p>

      <section className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
          Visakhapatnam Citizen Services · Demo
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          eVisa &amp; citizen services portal
        </h1>
        <p className="max-w-2xl text-zinc-600">
          Apply for a tourist eVisa, track an application, or book an
          appointment. A simple government-style portal used to show how the
          agent layer works.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {services.map((service) => (
          <div
            key={service.title}
            className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-6"
          >
            <h2 className="font-semibold">{service.title}</h2>
            <p className="text-sm leading-relaxed text-zinc-600">
              {service.body}
            </p>
            <span className="mt-auto pt-3 text-xs text-zinc-400">
              Coming in the build days
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
