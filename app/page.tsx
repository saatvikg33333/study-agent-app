"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TopNav from "./components/top-nav";

type ChatSession = {
  id: string;
  createdAt: string;
  title: string;
  lastMessage: string;
  messages: ChatMessage[];
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  subject?: string;
  concept?: string;
  savePayload?: SaveConceptPayload | null;
  saving?: boolean;
  saved?: boolean;
  saveError?: string | null;
};

type SaveConceptPayload = {
  subject: string;
  concept: string;
  masteryLevel: string;
  overviewGist: string;
  deepDiveGist: string[];
  strongAreas: string[];
  weakAreas: string[];
  nextSteps: string[];
  notes: string;
};

type DetectConceptResponse = {
  subject?: string;
  concept?: string;
  error?: string;
};

const initialSystemMessage: ChatMessage = {
  id: "system",
  role: "assistant",
  text: "Welcome! Ask a learning question and I’ll help you study. Messages are analyzed for subject and concept before chat generation.",
};

function parseField(text: string, label: string) {
  const matcher = new RegExp(`${label}:?\\s*(.*)`, "i");
  const match = text.match(matcher);
  return match?.[1]?.trim() ?? "";
}

function parseArrayField(text: string, label: string) {
  const heading = new RegExp(`${label}:?\\s*$`, "im");
  const headingMatch = text.match(heading);

  if (!headingMatch) {
    const singleLine = parseField(text, label);
    if (singleLine) {
      return singleLine.split(/[,;]\\s*/).filter(Boolean);
    }
    return [];
  }

  const after = text.slice(headingMatch.index! + headingMatch[0].length);
  const lines = after.split(/\\r?\\n/);
  const items: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) break;
    if (/^(?:[-*+]\\s+)/.test(trimmed)) {
      items.push(trimmed.replace(/^(?:[-*+]\\s+)/, "").trim());
    } else if (/^[A-Za-z][A-Za-z ]*:/i.test(trimmed)) {
      break;
    } else {
      items.push(trimmed);
    }
  }

  return items.filter(Boolean);
}

function parseSaveConceptPayload(responseText: string, subject: string, concept: string): SaveConceptPayload {
  const masteryLevel = parseField(responseText, "Mastery level") || parseField(responseText, "Level") || "Developing";
  const overviewGist = parseField(responseText, "Overview gist") || parseField(responseText, "Overview") || responseText.slice(0, 200);
  const deepDiveGist = parseArrayField(responseText, "Deep dive gist");
  const strongAreas = parseArrayField(responseText, "Strong areas");
  const weakAreas = parseArrayField(responseText, "Weak areas");
  const nextSteps = parseArrayField(responseText, "Next steps");
  const notes = parseField(responseText, "Notes") || responseText;

  return {
    subject,
    concept,
    masteryLevel,
    overviewGist,
    deepDiveGist: deepDiveGist.length ? deepDiveGist : [overviewGist],
    strongAreas,
    weakAreas,
    nextSteps,
    notes,
  };
}

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([initialSystemMessage]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [lastDetected, setLastDetected] = useState<DetectConceptResponse>({});
  const [savedSessions, setSavedSessions] = useState<ChatSession[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const canSave = useMemo(() => {
    const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant");
    return !!lastAssistant?.savePayload && !!lastDetected.subject && !!lastDetected.concept;
  }, [messages, lastDetected]);

  useEffect(() => {
    const stored = window.localStorage.getItem("study-agent-chat-history");
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as ChatSession[];
      setSavedSessions(parsed);
    } catch {
      setSavedSessions([]);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("study-agent-chat-history", JSON.stringify(savedSessions));
  }, [savedSessions]);

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const appendMessage = useCallback((message: ChatMessage) => {
    setMessages((current) => [...current, message]);
    setTimeout(scrollToBottom, 50);
  }, [scrollToBottom]);

  const sendMessage = useCallback(async () => {
    const text = draft.trim();
    if (!text || isSending) return;
    setDraft("");
    setIsSending(true);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text,
    };

    appendMessage(userMessage);

    const detectRes = await fetch("/api/detect-concept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userMessage: text }),
    });

    const detected: DetectConceptResponse = detectRes.ok ? await detectRes.json() : {};
    setLastDetected(detected);

    const chatRequest = {
      userMessage: text,
      subject: detected.subject ?? "",
      concept: detected.concept ?? "",
    };

    const assistantMessage: ChatMessage = {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      text: "",
      subject: detected.subject,
      concept: detected.concept,
      savePayload: null,
    };

    appendMessage(assistantMessage);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chatRequest),
      });

      if (!response.body) {
        throw new Error("No response body from chat API");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";
      let finished = false;

      while (!finished) {
        const { done, value } = await reader.read();
        if (done) {
          finished = true;
          break;
        }
        assistantText += decoder.decode(value, { stream: true });
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantMessage.id ? { ...message, text: assistantText } : message,
          ),
        );
      }

      if (assistantText) {
        const savePayload = detected.subject && detected.concept
          ? parseSaveConceptPayload(assistantText, detected.subject, detected.concept)
          : null;

        setMessages((current) =>
          current.map((message) =>
            message.id === assistantMessage.id ? { ...message, text: assistantText, savePayload } : message,
          ),
        );
      }
    } catch (error) {
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantMessage.id
            ? { ...message, text: "Sorry, something went wrong while generating the response." }
            : message,
        ),
      );
    } finally {
      setIsSending(false);
      setTimeout(scrollToBottom, 50);
    }
  }, [appendMessage, draft, isSending]);

  const saveProgress = useCallback(async () => {
    const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant");
    if (!lastAssistant?.savePayload) return;

    setMessages((current) =>
      current.map((message) =>
        message.id === lastAssistant.id
          ? { ...message, saving: true, saveError: null }
          : message,
      ),
    );

    try {
      const response = await fetch("/api/save-concept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lastAssistant.savePayload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const message = errorData?.error ?? 'Failed to save progress';
        throw new Error(message);
      }

      setMessages((current) =>
        current.map((message) =>
          message.id === lastAssistant.id
            ? { ...message, saving: false, saved: true, saveError: null }
            : message,
        ),
      );

      const session: ChatSession = {
        id: lastAssistant.id,
        createdAt: new Date().toISOString(),
        title: `${lastAssistant.subject || 'Study'} • ${lastAssistant.concept || 'Conversation'}`,
        lastMessage: lastAssistant.text.slice(0, 80),
        messages,
      };

      setSavedSessions((current) => [session, ...current]);
    } catch (error) {
      setMessages((current) =>
        current.map((message) =>
          message.id === lastAssistant.id
            ? { ...message, saving: false, saved: false, saveError: (error as Error).message }
            : message,
        ),
      );
    }
  }, [messages]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <TopNav />

        <div className="flex-1 overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-900/90 shadow-inner shadow-slate-950/20">
          <div className="flex h-full flex-col">
            <div className="overflow-y-auto px-6 py-6" style={{ minHeight: 0, maxHeight: "calc(100vh - 380px)" }}>
              {messages.map((message) => (
                <div key={message.id} className={`mb-4 flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] space-y-2 ${message.role === "user" ? "rounded-3xl rounded-br-none bg-slate-800 px-4 py-3 text-right text-slate-100 shadow-md shadow-slate-950/20" : "rounded-3xl rounded-bl-none bg-slate-950/90 px-4 py-3 text-left text-slate-100 shadow-sm shadow-slate-950/30"}`}>
                    <p className="text-xs uppercase tracking-[0.16em] text-slate-500">{message.role === "user" ? "You" : "Assistant"}</p>
                    <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>
                    {message.savePayload ? (
                      <div className="mt-2 space-y-2 text-right">
                        <button
                          type="button"
                          onClick={saveProgress}
                          disabled={message.saving}
                          className="inline-flex items-center rounded-full bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:bg-slate-700/60"
                        >
                          {message.saving ? 'Saving…' : message.saved ? 'Saved' : 'Save progress'}
                        </button>
                        {message.saveError ? (
                          <p className="text-xs text-rose-300">{message.saveError}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {savedSessions.length > 0 ? (
              <div className="border-t border-slate-800 bg-slate-950/90 px-6 py-6">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">Saved progress</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {savedSessions.map((session) => (
                    <div key={session.id} className="rounded-3xl border border-slate-800 bg-slate-900/95 p-4">
                      <p className="text-sm font-semibold text-slate-100">{session.title}</p>
                      <p className="mt-1 text-xs text-slate-500">{new Date(session.createdAt).toLocaleString()}</p>
                      <p className="mt-3 text-sm text-slate-300">{session.lastMessage}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="border-t border-slate-800 bg-slate-950/90 px-6 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label htmlFor="chat-input" className="sr-only">Message</label>
                <textarea
                  id="chat-input"
                  rows={2}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  className="min-h-[72px] flex-1 resize-none rounded-3xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-100 outline-none ring-1 ring-transparent transition focus:border-slate-600 focus:ring-slate-500/30"
                  placeholder="Type your study question here…"
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={isSending || !draft.trim()}
                  className="inline-flex h-12 items-center justify-center rounded-3xl bg-slate-700 px-6 text-sm font-semibold text-slate-100 transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:bg-slate-700/60"
                >
                  {isSending ? "Sending…" : "Send"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
