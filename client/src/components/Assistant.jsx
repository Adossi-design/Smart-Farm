import { useMutation } from '@tanstack/react-query';
import { RotateCcw, SendHorizontal, Sparkles, X } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAssistantNudge } from '../hooks/useAssistantNudge';
import { usePhoneSheet } from '../hooks/usePhoneSheet';
import { api } from '../lib/api';
import { cx } from '../lib/cx';
import { formatCFA } from '../lib/format';
import { session } from '../lib/storage';
import { LeafPattern, Sprig } from './Botanical';
import ProductImage from './ProductImage';

const STORAGE_KEY = 'toumai.assistant';
const MAX_HISTORY = 20;

const SUGGESTIONS = [
  'What vegetables are available?',
  'Show me fish under 3 000 CFA',
  'How do I place an order?',
  'How should I store tomatoes?'
];

function renderInline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.length > 4 && part.startsWith('**') && part.endsWith('**') ? (
      <strong key={index} className="font-semibold text-leaf-950">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={index}>{part.replace(/(^|\s)\*(?=\S)|(?<=\S)\*(\s|$)/g, '$1$2')}</Fragment>
    )
  );
}

/** Renders the small subset of Markdown the model uses: paragraphs, bullet lists and bold. */
function RichText({ text }) {
  const blocks = [];
  let list = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bullet) {
      if (!list) {
        list = [];
        blocks.push({ type: 'list', items: list });
      }
      list.push(bullet[1]);
      continue;
    }
    list = null;
    if (line) blocks.push({ type: 'p', text: line.replace(/^#+\s*/, '') });
  }

  return (
    <div className="space-y-2">
      {blocks.map((block, index) =>
        block.type === 'list' ? (
          <ul key={index} className="space-y-1.5">
            {block.items.map((item, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-leaf-500" aria-hidden />
                <span>{renderInline(item)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>{renderInline(block.text)}</p>
        )
      )}
    </div>
  );
}

function ProductChip({ product, onNavigate }) {
  return (
    <Link
      to={`/products/${product.id}`}
      onClick={onNavigate}
      className="flex w-full shrink-0 items-center overflow-hidden rounded-2xl border border-sage-200 bg-white transition hover:shadow-card sm:w-44 sm:flex-col sm:items-stretch sm:hover:-translate-y-0.5"
    >
      <ProductImage product={product} className="h-[4.5rem] w-24 shrink-0 sm:h-24 sm:w-full" iconClassName="h-6 w-6" />
      <div className="min-w-0 flex-1 p-2.5">
        <p className="truncate text-sm font-semibold text-leaf-950">{product.name}</p>
        <p className="text-xs font-semibold text-leaf-700">
          {formatCFA(product.price)} <span className="font-normal text-sage-500">/ {product.unit}</span>
        </p>
        <p className="truncate text-xs text-sage-500">
          {product.seller}
          {product.location && ` · ${product.location}`}
        </p>
      </div>
    </Link>
  );
}

function Bubble({ from, children }) {
  return from === 'user' ? (
    <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg bg-leaf-700 px-4 py-2.5 text-[15px] text-white sm:text-sm">{children}</div>
  ) : (
    <div className="flex items-end gap-2">
      <span className="mb-0.5 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-leaf-100 text-leaf-700 sm:flex">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
      </span>
      <div className="min-w-0 max-w-[92%] break-words rounded-3xl rounded-bl-lg bg-white px-4 py-2.5 text-[15px] leading-relaxed text-sage-800 shadow-sm ring-1 ring-sage-200/70 sm:max-w-[85%] sm:text-sm">
        {children}
      </div>
    </div>
  );
}

export default function Assistant({ raised, hideOnPhone }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => {
    const stored = session.get(STORAGE_KEY, []);
    return Array.isArray(stored) ? stored : [];
  });
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    session.set(STORAGE_KEY, messages);
  }, [messages]);

  // The button stretches to offer help; the hook decides when, based on how the visitor is browsing
  const { message, speaking, turn } = useAssistantNudge(open);
  const [hovered, setHovered] = useState(false);
  const openChat = () => {
    setHovered(false);
    setOpen(true);
  };

  const chat = useMutation({
    mutationFn: (history) =>
      api('/api/assistant/chat', {
        method: 'POST',
        body: { messages: history.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content })) }
      }),
    onSuccess: (data) => {
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: data.reply, products: data.products || [], degraded: Boolean(data.degraded) }
      ]);
    }
  });

  // Free-tier replies can take a while; after a few seconds, reassure the user it's still working.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!chat.isPending) return undefined;
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [chat.isPending]);

  const sheetStyle = usePhoneSheet(open);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, chat.isPending, slow, open, sheetStyle?.height]);

  useEffect(() => {
    // On touch screens the keyboard would cover the chat as soon as it opens, so wait for a tap
    if (open && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
  }, [open]);

  const send = (text) => {
    const content = text.trim();
    if (!content || chat.isPending) return;
    const history = [...messages, { role: 'user', content }];
    setMessages(history);
    setInput('');
    chat.mutate(history);
  };

  const retry = () => {
    if (messages.at(-1)?.role === 'user') chat.mutate(messages);
  };

  const reset = () => {
    setMessages([]);
    chat.reset();
  };

  const closeOnSmallScreens = () => {
    if (window.innerWidth < 768) setOpen(false);
  };

  if (!open) {
    const expanded = speaking || hovered;
    return (
      <button
        type="button"
        onClick={openChat}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={cx(
          'group fixed right-4 z-30 h-12 items-center rounded-full bg-leaf-900 px-2 text-sm font-semibold text-white shadow-pop transition-colors hover:bg-leaf-800 sm:right-6 md:bottom-6',
          hideOnPhone ? 'hidden md:flex' : 'flex',
          raised ? 'bottom-24' : 'bottom-6'
        )}
        aria-label="Open the market assistant"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sun-400 text-leaf-950 transition-transform group-hover:rotate-12">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
        {/* The button is anchored on the right, so widening this column slides the icon to the left */}
        <span className={cx('grid transition-[grid-template-columns] duration-500 ease-out motion-reduce:transition-none', expanded ? 'grid-cols-[1fr]' : 'grid-cols-[0fr]')}>
          <span className="overflow-hidden whitespace-nowrap">
            <span className={cx('block pl-2.5 pr-2 transition-opacity duration-300', expanded ? 'opacity-100 delay-150' : 'opacity-0')}>
              {message.split(' ').map((word, index) => (
                <Fragment key={`${turn}-${index}`}>
                  {index > 0 && ' '}
                  <span className={cx('inline-block motion-reduce:animate-none', hovered ? 'animate-word-loop' : 'animate-word')} style={{ animationDelay: `${300 + index * 300}ms` }}>
                    {word}
                  </span>
                </Fragment>
              ))}
            </span>
          </span>
        </span>
      </button>
    );
  }

  return (
    <section
      className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] animate-sheet-up flex-col overflow-hidden bg-sage-50 shadow-pop md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[min(680px,82vh)] md:w-[400px] md:animate-fade-up md:rounded-4xl md:border md:border-sage-200"
      style={sheetStyle}
      aria-label="Market assistant"
    >
      <header className="relative shrink-0 overflow-hidden bg-leaf-900 py-2.5 pl-4 pr-2 text-white md:pb-5 md:pl-5 md:pr-4 md:pt-4">
        <LeafPattern className="text-white opacity-[0.05]" />
        <Sprig className="pointer-events-none absolute -right-3 -top-6 hidden h-32 rotate-[25deg] text-leaf-700/60 md:block" veins={false} />
        <div className="relative flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-sun-400 text-leaf-950 md:h-10 md:w-10">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-lg font-semibold leading-tight text-white">Market assistant</h2>
            <p className="truncate text-xs text-leaf-200">Help with products and farming</p>
          </div>
          {messages.length > 0 && (
            <button type="button" onClick={reset} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-leaf-100 hover:bg-white/10" aria-label="Start a new conversation" title="New conversation">
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => setOpen(false)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-leaf-100 hover:bg-white/10" aria-label="Close assistant">
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4 sm:space-y-4 sm:px-4 sm:py-5" aria-live="polite">
        <Bubble from="assistant">
          Hello. I can search the market, compare prices and answer questions about produce and farming. How may I assist you?
        </Bubble>

        {messages.length === 0 && (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:pl-9">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => send(suggestion)}
                className="rounded-2xl border border-leaf-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium leading-snug text-leaf-800 transition hover:border-leaf-400 hover:bg-leaf-50 sm:rounded-full sm:px-3.5 sm:py-2 sm:text-xs"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {messages.map((message, index) =>
          message.role === 'user' ? (
            <Bubble key={index} from="user">
              {message.content}
            </Bubble>
          ) : (
            <div key={index} className="space-y-2.5">
              <Bubble from="assistant">
                {message.degraded && (
                  <span className="mb-1.5 inline-flex rounded-full bg-sun-100 px-2 py-0.5 text-[11px] font-semibold text-sun-700">Catalog search</span>
                )}
                <RichText text={message.content} />
              </Bubble>
              {message.products?.length > 0 && (
                <div className="scrollbar-none flex flex-col gap-2 sm:-mx-4 sm:flex-row sm:gap-2.5 sm:overflow-x-auto sm:px-4 sm:pb-1 sm:pl-[3.25rem]">
                  {message.products.map((product) => (
                    <ProductChip key={product.id} product={product} onNavigate={closeOnSmallScreens} />
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {chat.isPending && (
          <div className="space-y-1.5" role="status">
            <div className="flex items-end gap-2">
              <span className="hidden h-7 w-7 items-center justify-center rounded-full bg-leaf-100 text-leaf-700 sm:flex">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
              </span>
              <div className="flex items-center gap-1 rounded-3xl rounded-bl-lg bg-white px-4 py-3.5 shadow-sm ring-1 ring-sage-200/70">
                <span className="sr-only">The assistant is typing</span>
                {[0, 150, 300].map((delay) => (
                  <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-leaf-400" style={{ animationDelay: `${delay}ms` }} />
                ))}
              </div>
            </div>
            {slow && <p className="text-xs sm:pl-9 text-sage-500">Your request is still being processed. The service may respond slowly during busy periods.</p>}
          </div>
        )}

        {chat.isError && (
          <div className="rounded-2xl border sm:ml-9 border-clay-200 bg-clay-50 px-4 py-3 text-sm text-clay-700">
            {chat.error.message}{' '}
            {chat.error.details?.code !== 'not_configured' && (
              <button type="button" onClick={retry} className="font-semibold underline underline-offset-2">
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
        className="shrink-0 border-t border-sage-200 bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3"
      >
        <div className="flex items-end gap-2 rounded-[1.75rem] border border-sage-300 bg-sage-50 p-1.5 transition focus-within:border-leaf-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-leaf-500/15">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send(input);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Ask about products…"
            className="block h-10 max-h-28 min-w-0 flex-1 resize-none bg-transparent py-2 pl-3 text-base leading-6 text-leaf-950 placeholder:text-sage-500 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 sm:text-[15px]"
            aria-label="Message the assistant"
          />
          <button
            type="submit"
            disabled={!input.trim() || chat.isPending}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf-600 text-white transition hover:bg-leaf-700 disabled:bg-sage-200 disabled:text-sage-400"
            aria-label="Send"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
}
