'use client'

import { useMemo, useState } from 'react'
import {
  CheckCheck,
  ChevronLeft,
  MoreVertical,
  Paperclip,
  Search,
  Send,
  Settings2,
  MessageSquare,
} from 'lucide-react'
import {
  DUMMY_CONVERSATIONS,
  EMPTY_CONVERSATIONS,
  type Conversation,
  type ChatMessage,
} from '@/lib/conversations-dummy'
import { useToast } from '@/components/ui/Toast'
import { EmptyState } from '@/components/ui/PageStates'
import { DemoLoadGate } from '@/components/ui/DemoLoadGate'

type InboxFilter = 'all' | 'unread' | 'open'

function relativeTime(iso: string) {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diffMs = Math.max(0, now - then)
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days}d`
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}

function formatMsgTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function displayName(c: Conversation) {
  return c.name ?? c.phone
}

function hasUrdu(text: string) {
  return /[\u0600-\u06FF]/.test(text)
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  )
}

function MessageBubble({ m }: { m: ChatMessage }) {
  const isAi = m.role === 'ai'
  return (
    <div className={`flex ${isAi ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`relative max-w-[85%] px-3.5 py-2.5 shadow-sm sm:max-w-[68%] ${
          isAi
            ? 'rounded-2xl rounded-br-md bg-gradient-to-br from-[#FF4D00] via-brand to-brand-dark text-white shadow-[0_4px_14px_rgba(230,81,0,0.28)]'
            : 'rounded-2xl rounded-bl-md bg-white text-neutral-900 shadow-sm ring-1 ring-black/5'
        }`}
      >
        {isAi ? (
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-white/85">
            AI waiter
          </p>
        ) : null}
        <p
          className="text-[14px] leading-relaxed"
          dir={m.urdu || hasUrdu(m.text) ? 'rtl' : 'ltr'}
          lang={m.urdu || hasUrdu(m.text) ? 'ur' : 'en'}
        >
          {m.text}
        </p>
        <div
          className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] ${
            isAi ? 'text-white/75' : 'text-neutral-400'
          }`}
        >
          <span>{formatMsgTime(m.at)}</span>
          {isAi ? <CheckCheck className="h-3.5 w-3.5" strokeWidth={2} /> : null}
        </div>
      </div>
    </div>
  )
}

function Composer({
  draft,
  setDraft,
  onSend,
  disabled,
}: {
  draft: string
  setDraft: (v: string) => void
  onSend: () => void
  disabled?: boolean
}) {
  return (
    <form
      className="border-t border-neutral-200/80 bg-white px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSend()
      }}
    >
      <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-[#F7F7F5] px-2 py-1.5 pl-3">
        <button
          type="button"
          className="rounded-full p-2 text-neutral-400 transition hover:bg-white hover:text-neutral-700 disabled:opacity-40"
          aria-label="Attach"
          disabled={disabled}
        >
          <Paperclip className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          disabled={disabled}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || !draft.trim()}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-md shadow-orange-500/30 transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Send"
        >
          <Send className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
    </form>
  )
}

function ConversationsInner() {
  const [forceEmpty, setForceEmpty] = useState(false)
  const [conversations, setConversations] = useState(DUMMY_CONVERSATIONS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [draft, setDraft] = useState('')
  const { success, error } = useToast()

  const list = forceEmpty ? EMPTY_CONVERSATIONS : conversations

  const unreadTotal = useMemo(
    () => list.reduce((s, c) => s + (c.unread > 0 ? 1 : 0), 0),
    [list]
  )

  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...list]
      .filter((c) => {
        if (filter === 'unread' && c.unread === 0) return false
        if (filter === 'open' && !c.open) return false
        if (!q) return true
        return (
          (c.name ?? '').toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.lastMessage.toLowerCase().includes(q)
        )
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
  }, [list, query, filter])

  const selected = useMemo(
    () => list.find((c) => c.id === selectedId) ?? null,
    [list, selectedId]
  )

  function openChat(id: string) {
    setSelectedId(id)
    setMobileChatOpen(true)
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unread: 0 } : c))
    )
  }

  function handleSend() {
    const text = draft.trim()
    if (!text || !selectedId) {
      error('Type a message first')
      return
    }
    const now = new Date().toISOString()
    const msg: ChatMessage = {
      id: `m-${Date.now()}`,
      role: 'ai',
      text,
      at: now,
    }
    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedId
          ? {
              ...c,
              messages: [...c.messages, msg],
              lastMessage: text,
              updatedAt: now,
            }
          : c
      )
    )
    setDraft('')
    success('Message sent (demo)')
  }

  if (forceEmpty) {
    return (
      <div className="px-4 py-6 sm:px-6 lg:px-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Conversations
          </h1>
          <button
            type="button"
            onClick={() => setForceEmpty(false)}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-50 disabled:opacity-40"
          >
            Restore demo chats
          </button>
        </div>
        <EmptyState
          title="No conversations yet"
          description="Customer WhatsApp chats will appear here once the bot is connected."
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] flex-col px-4 py-4 sm:px-6 lg:px-5 lg:py-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Conversations
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            WhatsApp inbox — customer chats with your AI waiter.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setForceEmpty(true)
              setSelectedId(null)
              setMobileChatOpen(false)
            }}
            className="hidden rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-500 transition hover:bg-neutral-50 sm:inline-flex"
          >
            Preview empty
          </button>
          <button
            type="button"
            className="rounded-xl border border-neutral-200 bg-white p-2.5 text-neutral-500 transition hover:bg-neutral-50 hover:text-neutral-800 disabled:opacity-40"
            aria-label="Inbox settings"
          >
            <Settings2 className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-[640px] flex-1 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {/* Inbox */}
        <section
          className={`flex w-full max-w-full flex-col border-r border-neutral-100 bg-white sm:max-w-[360px] lg:max-w-[400px] ${
            mobileChatOpen ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <div className="space-y-3 border-b border-neutral-100 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full rounded-full border border-neutral-200 bg-[#F7F7F5] py-3 pl-11 pr-4 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-brand/40 focus:bg-white focus:ring-2 focus:ring-brand/15"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['all', 'All'],
                  ['unread', 'Unread'],
                  ['open', 'Open'],
                ] as const
              ).map(([key, label]) => {
                const active = filter === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-40 ${
                      active
                        ? 'bg-brand text-white shadow-md shadow-orange-500/25'
                        : 'bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    {label}
                    {key === 'unread' && unreadTotal > 0 ? (
                      <span
                        className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                          active
                            ? 'bg-white text-brand'
                            : 'bg-brand text-white'
                        }`}
                      >
                        {unreadTotal}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>

          <ul className="flex-1 overflow-y-auto">
            {sorted.length === 0 ? (
              <li className="flex flex-col items-center justify-center gap-2 px-6 py-20 text-center">
                <MessageSquare
                  className="h-10 w-10 text-neutral-300"
                  strokeWidth={1.5}
                />
                <p className="text-sm font-semibold text-neutral-800">
                  No matching chats
                </p>
                <p className="text-xs text-neutral-500">
                  Try another filter or search.
                </p>
              </li>
            ) : (
              sorted.map((c) => {
                const active = c.id === selectedId
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => openChat(c.id)}
                      className={`relative flex w-full gap-3 border-b border-neutral-50 px-4 py-3.5 text-left transition hover:bg-brand-light ${
                        active ? 'bg-brand-light' : 'bg-white'
                      }`}
                    >
                      {active ? (
                        <span
                          aria-hidden
                          className="absolute inset-y-0 left-0 w-1 bg-brand"
                        />
                      ) : null}
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                          active
                            ? 'bg-brand text-white'
                            : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {displayName(c).charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-bold text-neutral-900">
                              {displayName(c)}
                            </p>
                            <p className="truncate text-xs text-neutral-400">
                              {c.phone}
                            </p>
                          </div>
                          <span className="shrink-0 pt-0.5 text-[11px] font-medium text-neutral-400">
                            {relativeTime(c.updatedAt)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <p
                            className={`min-w-0 flex-1 truncate text-[13px] ${
                              c.unread > 0
                                ? 'font-semibold text-neutral-800'
                                : 'text-neutral-500'
                            }`}
                            dir={hasUrdu(c.lastMessage) ? 'rtl' : undefined}
                          >
                            {c.lastMessage}
                          </p>
                          {c.unread > 0 ? (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">
                              {c.unread}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </section>

        {/* Desktop transcript */}
        <section className="hidden min-w-0 flex-1 flex-col bg-[#FAF8F5] sm:flex">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-light">
                <MessageSquare
                  className="h-8 w-8 text-brand"
                  strokeWidth={1.5}
                />
              </div>
              <p className="text-base font-semibold text-neutral-900">
                Select a chat to view
              </p>
              <p className="max-w-xs text-sm text-neutral-500">
                Pick a conversation from the inbox to see the full transcript.
              </p>
            </div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-neutral-200/80 bg-white px-5 py-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {displayName(selected).charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-neutral-900">
                    {displayName(selected)}
                  </p>
                  <p className="text-xs text-neutral-500">{selected.phone}</p>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-50"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  className="rounded-lg p-2 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
                  aria-label="More options"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
                <div className="flex justify-center py-1">
                  <span className="rounded-full bg-neutral-200/80 px-3 py-1 text-[11px] font-semibold text-neutral-600">
                    Today
                  </span>
                </div>
                {selected.messages.map((m) => (
                  <MessageBubble key={m.id} m={m} />
                ))}
              </div>
              <Composer
                draft={draft}
                setDraft={setDraft}
                onSend={handleSend}
              />
            </>
          )}
        </section>

        {/* Mobile full-screen chat */}
        {mobileChatOpen && selected ? (
          <section className="absolute inset-0 z-10 flex flex-col bg-[#FAF8F5] sm:hidden">
            <header className="flex items-center gap-2 border-b border-neutral-200 bg-white px-3 py-3">
              <button
                type="button"
                onClick={() => setMobileChatOpen(false)}
                className="rounded-xl p-2 text-neutral-600 transition hover:bg-neutral-100"
                aria-label="Back to inbox"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                {displayName(selected).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-neutral-900">
                  {displayName(selected)}
                </p>
                <p className="text-xs text-neutral-500">{selected.phone}</p>
              </div>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
              {selected.messages.map((m) => (
                <MessageBubble key={m.id} m={m} />
              ))}
            </div>
            <Composer draft={draft} setDraft={setDraft} onSend={handleSend} />
          </section>
        ) : null}
      </div>
    </div>
  )
}

export function ConversationsPageClient() {
  return (
    <DemoLoadGate rows={6}>
      <ConversationsInner />
    </DemoLoadGate>
  )
}
