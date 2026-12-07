"use client";

import Link from "next/link";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { PublicApiError } from "@/lib/api";
import {
  ASSISTANT_STORAGE_KEY,
  type AssistantMessage,
  type AssistantSessionState,
  createInitialAssistantState,
  extractInternalStorefrontLinks,
  parseAssistantState,
  sendAssistantMessage,
} from "@/lib/assistant";
import { getPublicSiteSettings } from "@/lib/site-settings";

function renderInlineFormatting(line: string, keyPrefix: string): ReactNode[] {
  const cleaned = line
    .replace(/^#{1,4}\s+/, "")
    .replace(/^\*\s+/, "• ")
    .replace(/\[([^\]]+)\]\((\/[a-z0-9/-]+)\)/gi, "$1 ($2)");
  const tokens = cleaned.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={`${keyPrefix}-b-${idx}`}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={`${keyPrefix}-c-${idx}`} className="ai-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={`${keyPrefix}-t-${idx}`}>{part}</span>;
  });
}

function renderFormattedText(text: string): ReactNode {
  const lines = text.split(/\r?\n/);
  return lines.map((line, index) => (
    <span key={`line-${index}`}>
      {renderInlineFormatting(line, `l-${index}`)}
      {index < lines.length - 1 && <br />}
    </span>
  ));
}

function readInitialClientSession(): AssistantSessionState {
  if (typeof window === "undefined") {
    return createInitialAssistantState();
  }
  try {
    return parseAssistantState(
      window.sessionStorage.getItem(ASSISTANT_STORAGE_KEY),
    );
  } catch {
    return createInitialAssistantState();
  }
}

export function AiAssistantWidget() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [session, setSession] = useState<AssistantSessionState>(
    readInitialClientSession,
  );
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState<boolean>(() => {
    const initial = readInitialClientSession();
    return initial.open || initial.messages.length > 1;
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getPublicSiteSettings(controller.signal).then((settings) => {
      if (!controller.signal.aborted) {
        setEnabled(settings.ai_assistant_enabled !== false);
      }
    });

    return () => {
      controller.abort();
      activeAbort.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (enabled !== true) return;
    try {
      window.sessionStorage.setItem(
        ASSISTANT_STORAGE_KEY,
        JSON.stringify(session),
      );
    } catch {
      // Ignore sessionStorage quota issues
    }
  }, [enabled, session]);

  useEffect(() => {
    if (!session.open) return;
    const container = scrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [session.messages, session.open, sending]);

  useEffect(() => {
    if (!session.open) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setSession((prev) => ({ ...prev, open: false }));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [session.open]);

  if (enabled !== true) {
    return null;
  }

  function toggleOpen(nextOpen?: boolean) {
    const target = typeof nextOpen === "boolean" ? nextOpen : !session.open;
    setSession((prev) => ({ ...prev, open: target }));
    if (target) {
      setHasOpenedOnce(true);
      window.setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }

  function resetConversation() {
    activeAbort.current?.abort();
    setSending(false);
    setDraft("");
    setSession({
      ...createInitialAssistantState(),
      open: true,
    });
    window.setTimeout(() => textareaRef.current?.focus(), 40);
  }

  function prefillLookup(kind: "quote" | "order") {
    const template =
      kind === "quote"
        ? "Has Admin acknowledged my Quote Request RFQ-2026-____? Email: "
        : "What is the latest status and waybill for my Order ORD-2026-____? Email: ";
    setDraft(template);
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(template.length, template.length);
      }
    }, 30);
  }

  async function submitPrompt(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const currentInteractionId = session.interactionId;
    const currentSessionToken = session.sessionToken;

    setDraft("");
    setSending(true);
    setSession((prev) => ({
      ...prev,
      open: true,
      messages: [...prev.messages, userMsg],
    }));

    activeAbort.current?.abort();
    const controller = new AbortController();
    activeAbort.current = controller;

    try {
      const data = await sendAssistantMessage(
        {
          message: trimmed,
          interaction_id: currentInteractionId,
          session_token: currentSessionToken,
        },
        controller.signal,
      );

      if (controller.signal.aborted) return;

      const aiMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.reply,
        fallback: data.fallback,
      };

      setSession((prev) => ({
        ...prev,
        interactionId: data.interaction_id ?? prev.interactionId,
        sessionToken: data.session_token || prev.sessionToken,
        messages: [...prev.messages, aiMsg],
      }));
    } catch (error) {
      if (controller.signal.aborted) return;

      if (error instanceof PublicApiError && error.status === 503) {
        setEnabled(false);
        return;
      }

      const fallbackText =
        error instanceof PublicApiError
          ? error.message
          : "Sorry, we couldn’t reach IslaSource AI right now. You can submit a free request anytime at /request-quote.";

      setSession((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            text: fallbackText,
            fallback: true,
          },
        ],
      }));
    } finally {
      if (!controller.signal.aborted) {
        setSending(false);
      }
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitPrompt(draft);
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitPrompt(draft);
    }
  }

  return (
    <div className="ai-assistant-root no-print">
      {session.open && (
        <section
          className="ai-chat-drawer"
          aria-label="Ask IslaSource AI assistant"
        >
          <header className="ai-chat-header">
            <div className="ai-chat-header-brand">
              <span className="ai-chat-avatar" aria-hidden="true">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3l1.9 3.9L18 8.8l-3.9 1.9L12 14.6l-1.9-3.9L6.2 8.8l3.9-1.9L12 3z" />
                  <path d="M19 15l.9 1.9 1.9.9-1.9.9-.9 1.9-.9-1.9-1.9-.9 1.9-.9.9-1.9z" />
                </svg>
              </span>
              <div className="ai-chat-header-titles">
                <div className="ai-chat-title-row">
                  <strong>IslaSource AI</strong>
                  <span className="ai-badge-pill">AI Assistant</span>
                </div>
                <p>Automated answers from live IslaSource data</p>
              </div>
            </div>

            <div className="ai-chat-header-actions">
              <button
                type="button"
                className="ai-header-btn"
                onClick={resetConversation}
                title="Start a new AI conversation"
              >
                Reset
              </button>
              <button
                type="button"
                className="ai-header-close"
                aria-label="Minimize Ask IslaSource AI"
                onClick={() => toggleOpen(false)}
              >
                ✕
              </button>
            </div>
          </header>

          <div className="ai-disclosure-bar">
            AI assistant — for official confirmed pricing, submit a{" "}
            <Link href="/request-quote">Quote Request</Link>.
          </div>

          <div className="ai-chat-messages" ref={scrollRef} aria-live="polite">
            {session.messages.map((msg) => {
              const shortcuts =
                msg.role === "assistant"
                  ? extractInternalStorefrontLinks(msg.text)
                  : [];

              return (
                <div
                  key={msg.id}
                  className={`ai-msg-row ${msg.role === "user" ? "is-user" : "is-assistant"}`}
                >
                  <div className="ai-msg-bubble">
                    {msg.role === "assistant" && (
                      <span className="ai-msg-sender">IslaSource AI</span>
                    )}
                    <div className="ai-msg-text">
                      {renderFormattedText(msg.text)}
                    </div>
                    {shortcuts.length > 0 && (
                      <div className="ai-msg-links">
                        {shortcuts.map((shortcut) => (
                          <Link
                            key={shortcut.href}
                            href={shortcut.href}
                            className="ai-msg-link-pill"
                          >
                            {shortcut.label} →
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="ai-msg-row is-assistant">
                <div className="ai-msg-bubble ai-typing-bubble">
                  <span className="ai-typing-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>IslaSource AI is checking…</span>
                </div>
              </div>
            )}
          </div>

          <div className="ai-quick-chips" aria-label="Suggested AI questions">
            <button
              type="button"
              disabled={sending}
              onClick={() => prefillLookup("quote")}
            >
              Check Quote Status
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => prefillLookup("order")}
            >
              Order / Waybill
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() =>
                void submitPrompt(
                  "What Bantayan Island seafood is currently available in your catalog?",
                )
              }
            >
              Available Seafood
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() =>
                void submitPrompt(
                  "How do delivery, minimum kg, and Cebu Ceres Bus or Island Trucking work?",
                )
              }
            >
              Cebu Bus &amp; Trucking
            </button>
          </div>

          <form className="ai-chat-composer" onSubmit={handleFormSubmit}>
            <label htmlFor="islasource-ai-input" className="sr-only">
              Ask IslaSource AI
            </label>
            <textarea
              id="islasource-ai-input"
              ref={textareaRef}
              rows={3}
              maxLength={800}
              disabled={sending}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder="Ask in Bisaya, Tagalog, or English about seafood, trucking, RFQ, or order status… (Enter to send)"
              className="ai-chat-textarea"
            />
            <button
              type="submit"
              disabled={sending || draft.trim() === ""}
              className="ai-chat-send"
            >
              {sending ? "…" : "Send"}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="ai-launcher-btn"
        aria-label={session.open ? "Hide AI chat" : "Ask IslaSource AI"}
        aria-expanded={session.open}
        onClick={() => toggleOpen()}
      >
        <span className="ai-launcher-icon" aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          {!hasOpenedOnce && !session.open && (
            <span className="ai-launcher-dot" />
          )}
        </span>
        <span className="ai-launcher-label">
          {session.open ? "Hide AI chat" : "Ask IslaSource AI"}
        </span>
      </button>
    </div>
  );
}
