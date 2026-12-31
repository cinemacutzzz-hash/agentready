import Link from "next/link";

const cards = [
  {
    href: "/scan",
    step: "01",
    title: "Scan any website",
    body: "Paste a link. AgentReady reads the page and drafts the agent layer for it.",
  },
  {
    href: "/demo/index.html",
    step: "02",
    title: "See the demo site",
    body: "A citizen services portal wired to its generated agent layer.",
  },
  {
    href: "/inspector",
    step: "03",
    title: "Watch an agent use it",
    body: "The Agent Inspector discovers the site, reads its manifest and does a real task.",
  },
];

const outputs = [
  {
    file: "agent-manifest.json",
    body: "Names the front agent, network, model router, peer policy and the actions an agent may call.",
  },
  {
    file: "<network>.hocon → .network.json",
    body: "Grounded agent instructions, built and checked by the reference build_network.mjs.",
  },
  {
    file: "site-actions.js + site-content.json",
    body: "Permission-scoped website_* actions that read a snapshot of the site's public pages.",
  },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="space-y-5">
        <p className="text-sm font-medium uppercase tracking-wider text-blue-600">
          Open source toolkit + live playground
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Build the agent layer for any website.
        </h1>
        <p className="max-w-2xl text-lg text-zinc-600">
          Give AgentReady a website link. It builds the files AI agents need to
          understand the site and do tasks on it, safely and with permission.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/scan"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            Scan a website
          </Link>
          <Link
            href="/inspector"
            className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium hover:bg-zinc-50"
          >
            Open the Inspector
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group rounded-xl border border-zinc-200 p-6 transition hover:border-blue-300 hover:bg-blue-50/40"
          >
            <p className="font-mono text-xs text-zinc-400">{card.step}</p>
            <h2 className="mt-2 font-semibold group-hover:text-blue-700">
              {card.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              {card.body}
            </p>
          </Link>
        ))}
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-semibold tracking-tight">
          What a scan produces
        </h2>
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200">
          {outputs.map((item) => (
            <li
              key={item.file}
              className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <code className="w-64 shrink-0 font-mono text-sm text-blue-700">
                {item.file}
              </code>
              <span className="text-sm text-zinc-600">{item.body}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
