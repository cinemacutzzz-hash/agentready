"use client";

import { useState, type FormEvent } from "react";

type Message = {
  role: "agent" | "user";
  text: string;
};

const INITIAL_MESSAGES: Message[] = [
  {
    role: "agent",
    text: "Hi. I'm the Agent Inspector. I discover a site, read its agent manifest and do a real task on it. The agent brain gets connected in the Jan 1 integration block.",
  },
];

export default function InspectorPage() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setMessages((current) => [
      ...current,
      { role: "user", text },
      {
        role: "agent",
        text: "Not connected yet. For now I can only repeat what you said. Once the agent brain is wired, I will read the demo site's manifest and complete the task for you.",
      },
    ]);
    setDraft("");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">
          Agent Inspector
        </h1>
        <p className="max-w-2xl text-zinc-600">
          A chat window where an AI agent discovers the demo site, reads its
          manifest and completes a real task end to end.
        </p>
      </div>

      <div className="flex h-[28rem] flex-col rounded-xl border border-zinc-200">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((message, index) => (
            <div
              key={index}
              className={
                message.role === "user"
                  ? "ml-auto max-w-[80%] rounded-xl bg-blue-600 px-4 py-2.5 text-sm text-white"
                  : "max-w-[85%] rounded-xl bg-zinc-100 px-4 py-2.5 text-sm text-zinc-800"
              }
            >
              {message.text}
            </div>
          ))}
        </div>
        <form
          onSubmit={handleSubmit}
          className="flex gap-3 border-t border-zinc-200 p-4"
        >
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask the agent to do a task on the demo site..."
            aria-label="Message to the Agent Inspector"
            className="flex-1 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="submit"
            disabled={draft.trim().length === 0}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
