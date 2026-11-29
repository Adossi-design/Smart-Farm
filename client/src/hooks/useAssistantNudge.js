import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { session } from '../lib/storage';

const HELLO = 'Need help?';
const FIND = 'Let me help you find it';
const USED_KEY = 'toumai.assistant.opened';
const STRUGGLE_EVENT = 'toumai:struggling';

const ARRIVAL_MS = 2500;
const VISIBLE_MS = 4500;
const HELLO_GAP_MS = 12_000;
const FIND_GAP_MS = 30_000;
const GAP_AFTER_USE_MS = 60_000;
// Signs that someone is having trouble finding what they want
const LONG_SCROLL_SCREENS = 4;
const TURN_DISTANCE_PX = 250;
const TURNS = 4;
const TURNS_WITHIN_MS = 20_000;
const SEARCHES = 3;
const PAGE_MOVES = 6;
const MOVES_WITHIN_MS = 60_000;

/** Lets any screen tell the assistant that the shopper found nothing. */
export const reportStruggle = () => window.dispatchEvent(new Event(STRUGGLE_EVENT));

/** Decides when the assistant button should speak, and what it says. */
export function useAssistantNudge(open) {
  const [message, setMessage] = useState(HELLO);
  const [speaking, setSpeaking] = useState(false);
  const shownAt = useRef({ any: 0, find: 0 });
  const hideTimer = useRef(null);
  const moves = useRef([]);
  const lastKey = useRef(null);
  const scrolled = useRef({ y: 0, total: 0, leg: 0, direction: 0, turns: [] });
  const openRef = useRef(open);
  openRef.current = open;
  const location = useLocation();

  const speak = useCallback((text) => {
    if (openRef.current) return;
    const used = session.get(USED_KEY);
    const finding = text === FIND;
    const since = Date.now() - shownAt.current[finding ? 'find' : 'any'];
    if (since < (used ? GAP_AFTER_USE_MS : finding ? FIND_GAP_MS : HELLO_GAP_MS)) return;
    shownAt.current.any = Date.now();
    if (finding) shownAt.current.find = Date.now();
    setMessage(text);
    setSpeaking(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setSpeaking(false), VISIBLE_MS);
  }, []);

  useEffect(() => {
    const arrival = session.get(USED_KEY) ? undefined : setTimeout(() => !shownAt.current.any && speak(HELLO), ARRIVAL_MS);

    const onScroll = () => {
      const s = scrolled.current;
      const step = window.scrollY - s.y;
      if (!step) return;
      const direction = Math.sign(step);
      if (direction !== s.direction) {
        if (s.leg >= TURN_DISTANCE_PX) s.turns.push(Date.now());
        s.direction = direction;
        s.leg = 0;
      }
      s.y = window.scrollY;
      s.leg += Math.abs(step);
      s.total += Math.abs(step);
      s.turns = s.turns.filter((time) => Date.now() - time < TURNS_WITHIN_MS);
      if (s.total > window.innerHeight * LONG_SCROLL_SCREENS || s.turns.length >= TURNS) {
        s.total = 0;
        s.turns = [];
        speak(FIND);
      } else if (s.y > 200) {
        speak(HELLO);
      }
    };

    const onStruggle = () => speak(FIND);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener(STRUGGLE_EVENT, onStruggle);
    return () => {
      clearTimeout(arrival);
      clearTimeout(hideTimer.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener(STRUGGLE_EVENT, onStruggle);
    };
  }, [speak]);

  // Several searches, or hopping between pages, also count as having trouble
  useEffect(() => {
    if (lastKey.current === location.key) return;
    lastKey.current = location.key;
    scrolled.current = { y: 0, total: 0, leg: 0, direction: 0, turns: [] };
    const search = new URLSearchParams(location.search).get('q');
    moves.current = [...moves.current, { time: Date.now(), search }].filter((move) => Date.now() - move.time < MOVES_WITHIN_MS);
    const searches = new Set(moves.current.map((move) => move.search).filter(Boolean));
    if (searches.size >= SEARCHES || moves.current.length > PAGE_MOVES) {
      moves.current = [];
      speak(FIND);
    }
  }, [location, speak]);

  useEffect(() => {
    if (open) {
      session.set(USED_KEY, true);
      setSpeaking(false);
    }
  }, [open]);

  return { message, speaking };
}
