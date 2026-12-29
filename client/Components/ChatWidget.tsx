"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import RacketBuddy from "@/Components/RacketBuddy";
import { useSports } from "@/Context/SportsContext";
import { askChatbot } from "@/services/chat";

// Styles for the Markdown the assistant sends. Raw HTML in answers is
// ignored by react-markdown, so model output can't inject markup.
const markdownComponents: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold text-ink">{children}</strong>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
  ),
  h1: ({ children }) => <p className="mb-1 font-semibold">{children}</p>,
  h2: ({ children }) => <p className="mb-1 font-semibold">{children}</p>,
  h3: ({ children }) => <p className="mb-1 font-semibold">{children}</p>,
  a: ({ href, children }) => (
    <a
      href={href}
      className="font-medium text-forest underline"
      {...(href?.startsWith("http")
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="rounded bg-white/70 px-1 py-0.5 text-[0.85em]">
      {children}
    </code>
  ),
  table: ({ children }) => (
    <div className="mb-2 overflow-x-auto">
      <table className="w-full text-left text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-line px-2 py-1 font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-line/60 px-2 py-1">{children}</td>
  ),
};

type ChatMessage = {
  id: number;
  from: "user" | "bot";
  text: string;
  isError?: boolean;
};

const MAX_LENGTH = 1000;

const GREETING: ChatMessage = {
  id: 0,
  from: "bot",
  text: "Hi! I'm the Khellu assistant. Ask me anything about bookings, split payments, tournaments or rewards.",
};

// Floating help chat, shown to logged-in users on every page.
export default function ChatWidget() {
  const { session } = useSports();

  if (!session?.user) return null;

  // The key gives every user their own chat: logging out or switching account
  // starts a new one, so nobody sees the previous person's messages.
  return <Chat key={session.user.id} />;
}

function Chat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, sending, isOpen]);

  const addMessage = (message: Omit<ChatMessage, "id">) =>
    setMessages((previous) => [
      ...previous,
      { ...message, id: nextId.current++ },
    ]);

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();

    const text = input.trim();
    if (!text || sending) return;

    addMessage({ from: "user", text });
    setInput("");
    setSending(true);

    try {
      const answer = await askChatbot(text);
      addMessage({
        from: "bot",
        text: answer || "Sorry, I don't have an answer for that.",
      });
    } catch (error) {
      addMessage({
        from: "bot",
        text:
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
        isError: true,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {isOpen && (
        <div className="fixed bottom-24 right-4 z-[90] flex h-[min(560px,calc(100vh-8rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-line bg-sand shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-forest px-5 py-4 text-white">
            <div className="flex items-center gap-3">
              <RacketBuddy className="h-10 w-auto shrink-0 text-white" />
              <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-lime">
                Help
              </p>
              <p className="font-heading text-lg font-black uppercase leading-none">
                Khellu assistant
              </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
              className="rounded-full px-2 text-2xl leading-none text-white/80 hover:text-white"
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.from === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.from === "bot" && !message.isError ? (
                  // Assistant answers come as Markdown (bold, lists…):
                  // render it instead of showing the raw * and - signs.
                  <div className="max-w-[85%] rounded-2xl bg-mist/70 px-4 py-2.5 text-sm text-ink">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={markdownComponents}
                    >
                      {message.text}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
                      message.from === "user"
                        ? "bg-forest text-white"
                        : "border border-danger/30 bg-danger-soft text-danger"
                    }`}
                  >
                    {message.text}
                  </p>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <p className="rounded-2xl bg-mist/70 px-4 py-2.5 text-sm text-muted">
                  Typing…
                </p>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-line p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_LENGTH}
              placeholder="Type your question…"
              disabled={sending}
              className="input flex-1"
              aria-label="Message"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-accent px-4 py-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Send
            </button>
          </form>
        </div>
      )}

      {/* Floating button */}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close chat" : "Open chat"}
        className="fixed bottom-5 right-4 z-[90] flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink/20 bg-lime shadow-xl transition hover:scale-105"
      >
        {isOpen ? (
          <span className="text-3xl leading-none text-coal">×</span>
        ) : (
          <RacketBuddy className="h-12 w-auto translate-y-1 text-coal" />
        )}
      </button>
    </>
  );
}
