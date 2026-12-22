import { useRef, useState } from "react";
import { useAction, useConvexAuth } from "convex/react";
import { ConvexError } from "convex/values";
import { AnimatePresence, motion } from "motion/react";
import Markdown from "react-markdown";
import { Link } from "react-router-dom";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { SignInButton } from "@/components/ui/signin.tsx";
import { useLikeGuest } from "@/hooks/use-like-guest.ts";
import { useOnline } from "@/lib/offline-cache.ts";
import { cn } from "@/lib/utils.ts";

type ChatMessage = { role: "user" | "assistant"; content: string };
type Language = "es" | "en" | "fr";

const SUGGESTIONS = ["assistant.suggest1", "assistant.suggest2", "assistant.suggest3"] as const;

function toLanguage(lng: string): Language {
  const base = lng.slice(0, 2);
  return base === "en" || base === "fr" ? base : "es";
}

// Assistant replies link to profiles as relative paths; those open inside the app.
function MessageBody({ content, onNavigate }: { content: string; onNavigate: () => void }) {
  return (
    <Markdown
      components={{
        a: ({ href, children }) =>
          href?.startsWith("/") ? (
            <Link to={href} onClick={onNavigate} className="font-semibold text-primary underline underline-offset-2">
              {children}
            </Link>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline">
              {children}
            </a>
          ),
      }}
    >
      {content}
    </Markdown>
  );
}

type PanelProps = {
  onClose: () => void;
  messages: ChatMessage[];
  setMessages: (messages: ChatMessage[]) => void;
};

function ChatPanel({ onClose, messages, setMessages }: PanelProps) {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const guest = useLikeGuest();
  const online = useOnline();
  const canUse = isAuthenticated || guest !== undefined;
  const ask = useAction(api.assistant.ask);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const scrollDown = () => requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: "smooth" }));

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || pending) return;
    const next: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(next);
    setDraft("");
    setError(null);
    setPending(true);
    scrollDown();
    try {
      const reply = await ask({ messages: next, language: toLanguage(i18n.language), guest });
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setError(e instanceof ConvexError && typeof e.data?.message === "string" ? e.data.message : t("assistant.error"));
    } finally {
      setPending(false);
      scrollDown();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(draft);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24, scale: 0.96 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      role="dialog"
      aria-label={t("assistant.title")}
      className="fixed right-3 bottom-24 z-50 flex h-[min(36rem,calc(100dvh-8rem))] w-[min(24rem,calc(100vw-1.5rem))] origin-bottom-right flex-col overflow-hidden rounded-3xl border bg-card shadow-2xl sm:right-6"
    >
      <header className="flex items-center gap-3 bg-secondary px-4 py-3 text-secondary-foreground">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-base font-semibold">{t("assistant.title")}</p>
          <p className="truncate text-xs opacity-80">{t("assistant.subtitle")}</p>
        </div>
        <Button size="icon" variant="ghost" onClick={onClose} aria-label={t("assistant.close")} className="text-secondary-foreground hover:bg-white/10 hover:text-secondary-foreground">
          <X className="size-4" />
        </Button>
      </header>

      {isLoading ? (
        <div className="grid flex-1 place-items-center">
          <Spinner />
        </div>
      ) : !canUse ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-accent text-primary">
            <MessageCircle className="size-7" />
          </span>
          <p className="font-serif text-xl font-semibold">{t("assistant.lockedTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("assistant.lockedText")}</p>
          <SignInButton size="lg" className="w-full" signInText={t("route.signIn")} />
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <div className="rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2.5 text-sm">{t("assistant.welcome")}</div>
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void send(t(key))}
                    disabled={!online}
                    className="cursor-pointer rounded-full border border-primary/30 bg-background px-3 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-accent disabled:opacity-50"
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm",
                  m.role === "user"
                    ? "ml-auto rounded-tr-sm bg-primary text-primary-foreground"
                    : "prose prose-sm rounded-tl-sm bg-muted text-foreground dark:prose-invert prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5",
                )}
              >
                {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <MessageBody content={m.content} onNavigate={onClose} />}
              </div>
            ))}
            {pending && (
              <div className="flex w-fit items-center gap-2 rounded-2xl rounded-tl-sm bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
                <Spinner className="size-3.5" /> {t("assistant.thinking")}
              </div>
            )}
            {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
            <div ref={endRef} />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
            className="flex items-end gap-2 border-t p-3"
          >
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={online ? t("assistant.placeholder") : t("assistant.offline")}
              disabled={!online}
              maxLength={1000}
              rows={1}
              className="max-h-28 min-h-10 resize-none rounded-2xl"
            />
            <Button type="submit" size="icon" disabled={!online || pending || !draft.trim()} aria-label={t("assistant.send")} className="shrink-0 rounded-full">
              <Send className="size-4" />
            </Button>
          </form>
        </>
      )}
    </motion.div>
  );
}

// "Asistente del Valle por IA": floating button on every page that opens the chat.
export default function AssistantWidget() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // Lives here so the conversation survives closing and reopening the panel.
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  return (
    <>
      <AnimatePresence>
        {open && <ChatPanel onClose={() => setOpen(false)} messages={messages} setMessages={setMessages} />}
      </AnimatePresence>
      <motion.button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? t("assistant.close") : t("assistant.open")}
        aria-expanded={open}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.6 }}
        className="fixed right-3 bottom-5 z-50 flex h-14 cursor-pointer items-center gap-2 rounded-full bg-primary pr-5 pl-4 text-primary-foreground shadow-xl ring-4 ring-primary/20 sm:right-6"
      >
        {open ? <X className="size-5" /> : <Sparkles className="size-5" />}
        <span className="text-sm font-semibold">{t("assistant.button")}</span>
      </motion.button>
    </>
  );
}
