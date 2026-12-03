import { apiEndpoints, publicApiRequest } from "./api";

export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  fallback?: boolean;
};

export type AssistantSessionState = {
  messages: AssistantMessage[];
  interactionId: string | null;
  sessionToken: string | null;
  open: boolean;
};

export type AssistantChatReply = {
  reply: string;
  interaction_id: string | null;
  session_token: string;
  fallback: boolean;
};

export type StorefrontShortcutLink = {
  href: string;
  label: string;
};

export const ASSISTANT_STORAGE_KEY = "islasource.assistant.v1";

export const INITIAL_ASSISTANT_MESSAGE: AssistantMessage = {
  id: "welcome",
  role: "assistant",
  text: "Maayong adlaw! I’m the **AI assistant** for IslaSource Seafoods. Ask me in **Bisaya/Cebuano, Tagalog, or English** about available Bantayan seafood, Cebu bus/trucking rules, or your Quote Request (`RFQ-...`) and Order (`ORD-...`) status.",
};

export function createInitialAssistantState(): AssistantSessionState {
  return {
    messages: [INITIAL_ASSISTANT_MESSAGE],
    interactionId: null,
    sessionToken: null,
    open: false,
  };
}

export function parseAssistantState(raw: string | null): AssistantSessionState {
  if (!raw) return createInitialAssistantState();

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return createInitialAssistantState();
    }

    const record = parsed as Record<string, unknown>;
    const rawMessages = Array.isArray(record.messages) ? record.messages : [];
    const messages: AssistantMessage[] = [];

    for (const entry of rawMessages.slice(-40)) {
      if (typeof entry !== "object" || entry === null) continue;
      const item = entry as Record<string, unknown>;
      if (
        typeof item.id === "string" &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.text === "string" &&
        item.text.trim() !== ""
      ) {
        messages.push({
          id: item.id,
          role: item.role,
          text: item.text,
          fallback: item.fallback === true,
        });
      }
    }

    return {
      messages: messages.length > 0 ? messages : [INITIAL_ASSISTANT_MESSAGE],
      interactionId:
        typeof record.interactionId === "string" && record.interactionId !== ""
          ? record.interactionId
          : null,
      sessionToken:
        typeof record.sessionToken === "string" && record.sessionToken !== ""
          ? record.sessionToken
          : null,
      open: record.open === true,
    };
  } catch {
    return createInitialAssistantState();
  }
}

const STATIC_ROUTE_LABELS: Record<string, string> = {
  "/seafood": "Browse seafood",
  "/request-quote": "Request a quote",
  "/how-it-works": "How it works & FAQ",
  "/blog": "Island blog",
  "/terms": "Terms & policies",
  "/about": "About IslaSource",
};

export function extractInternalStorefrontLinks(
  text: string,
): StorefrontShortcutLink[] {
  const seen = new Set<string>();
  const links: StorefrontShortcutLink[] = [];
  const pattern =
    /(?:^|[\s([`])(\/(?:seafood(?:\/[a-z0-9-]+)?|request-quote|how-it-works|blog(?:\/[a-z0-9-]+)?|terms|about))(?=$|[\s.,!?;:)\]`])/gi;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const href = match[1].toLowerCase();
    if (seen.has(href)) continue;
    seen.add(href);

    let label = STATIC_ROUTE_LABELS[href];
    if (!label) {
      if (href.startsWith("/seafood/")) {
        label = `View ${href.slice("/seafood/".length)}`;
      } else if (href.startsWith("/blog/")) {
        label = `Read ${href.slice("/blog/".length)}`;
      } else {
        label = href;
      }
    }

    links.push({ href, label });
    if (links.length >= 4) break;
  }

  return links;
}

export async function sendAssistantMessage(
  payload: {
    message: string;
    interaction_id?: string | null;
    session_token?: string | null;
  },
  signal?: AbortSignal,
): Promise<AssistantChatReply> {
  const result = await publicApiRequest<{ data: AssistantChatReply }>(
    apiEndpoints.assistantChat,
    {
      method: "POST",
      body: JSON.stringify({
        message: payload.message,
        interaction_id: payload.interaction_id ?? null,
        session_token: payload.session_token ?? null,
      }),
      ...(signal ? { signal } : {}),
    },
    "We couldn’t reach IslaSource AI right now. Please try again in a moment.",
  );

  return result.data;
}
