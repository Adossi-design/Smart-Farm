import { Op } from 'sequelize';
import { config } from '../config.js';
import { CATEGORIES, CATEGORY_LABELS } from '../constants.js';
import { containsInsensitive } from '../db.js';
import { HttpError } from '../middleware/errors.js';
import { Product, User } from '../models/index.js';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_TOOL_ROUNDS = 4;
const MIN_ATTEMPT_MS = 5_000;

// Google's free tier is often slow or overloaded. A reply may take up to turnBudgetMs; if the current
// model hasn't answered after hedgeAfterMs, the next model is asked in parallel and the first answer wins.
// Exported so tests can shorten them.
export const timings = { turnBudgetMs: 75_000, hedgeAfterMs: 12_000 };

const CATEGORY_GUIDE = Object.entries(CATEGORY_LABELS)
  .map(([id, label]) => `${id} = "${label}"`)
  .join(', ');

const SYSTEM_PROMPT = `You are the Toumaï Market assistant, built into an online marketplace where local farmers, fishers, butchers and food producers sell directly to buyers. Prices are in CFA francs.

What you do:
- Help buyers find products, compare options and understand prices. Whenever the user asks what is for sale, about availability, prices, or a kind of product, call search_products first and answer only from its results. Never invent listings, prices, sellers or stock.
- The catalog is written in English. Always search with English words, translating the user's words when they write in another language (for example, search "honey" when asked about "miel"). When the user asks for a kind of product, also use the category filter. If a search finds nothing, try once more with a broader or different word before saying it is not available.
- Categories (id = name): ${CATEGORY_GUIDE}. Use ids only in search_products; when talking to the user, use the category name, translated into their language.
- Answer practical questions about produce and farming: seasons, storage, freshness, basic growing advice.
- Explain how the marketplace works: add items to the cart, check out with a delivery address and phone number, pay the seller on delivery, message sellers from a listing, track orders on the Orders page, review sellers after delivery, report a listing or seller that looks wrong. Sellers manage listings and incoming orders from the Seller dashboard.

How you answer:
- Be warm, brief and practical. Use short paragraphs or tight bullet lists. Mention product names and prices exactly as the search returned them.
- If a search finds nothing, say so plainly and suggest a related category or a broader search.
- You cannot place orders, take payments, or contact sellers for the user; tell them how to do it themselves.
- Reply in the language the user writes in.
- Politely decline requests unrelated to food, farming or this marketplace.`;

const SEARCH_TOOL = {
  name: 'search_products',
  description:
    'Search the live marketplace catalog. Returns active listings with id, name, category, price in CFA, unit, stock, location and seller name.',
  parameters: {
    type: 'OBJECT',
    properties: {
      query: {
        type: 'STRING',
        description: 'English words to match in the product name or description, e.g. "tomatoes". Translate non-English words first.'
      },
      category: { type: 'STRING', format: 'enum', enum: CATEGORIES, description: 'Optional category filter.' },
      location: { type: 'STRING', description: 'Optional town or area, e.g. "Moundou".' },
      maxPrice: { type: 'INTEGER', description: 'Optional maximum price per unit in CFA.' }
    }
  }
};

export async function searchProducts({ query, category, location, maxPrice } = {}) {
  const where = { status: 'active', stock: { [Op.gt]: 0 } };
  const words = String(query || '')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 5);
  if (words.length) {
    where[Op.or] = words.flatMap((w) =>
      ['name', 'description', 'category'].map((field) => ({ [field]: containsInsensitive(w) }))
    );
  }
  if (category && CATEGORIES.includes(category)) where.category = category;
  if (location) where.location = containsInsensitive(String(location));
  if (Number.isFinite(Number(maxPrice)) && Number(maxPrice) > 0) where.price = { [Op.lte]: Number(maxPrice) };

  const products = await Product.findAll({
    where,
    include: [{ model: User, as: 'seller', attributes: ['id', 'name', 'ratingAvg'], where: { status: 'active' } }],
    order: [['createdAt', 'DESC']],
    limit: 8
  });

  return products.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    unit: p.unit,
    stock: p.stock,
    location: p.location,
    imageUrl: p.imageUrl,
    seller: p.seller.name,
    sellerRating: p.seller.ratingAvg
  }));
}

// --- Catalog fallback: used when Gemini is unavailable, so product questions still get answers. ---

const STOP_WORDS = new Set(
  (
    'about all and any are available best buy can cfa cheap cheapest do does fcfa find for fresh from get have how ' +
    'looking need please price prices sell selling show some than that the there this under want what where which ' +
    'who with you your less below over above franc francs much many good ' +
    'avez vous des les une pour avec est que qui quel quelle quels combien coûte coute cherche veux voudrais moins ' +
    'pas cher prix disponible sous vend vendez acheter'
  ).split(' ')
);

// Common French and Arabic produce words → the English words used in the catalog.
const TRANSLATIONS = {
  poisson: 'fish', poissons: 'fish', miel: 'honey', tomate: 'tomatoes', tomates: 'tomatoes', oignon: 'onions',
  oignons: 'onions', lait: 'milk', oeuf: 'eggs', oeufs: 'eggs', œufs: 'eggs', viande: 'beef', boeuf: 'beef',
  bœuf: 'beef', chèvre: 'goat', chevre: 'goat', chèvres: 'goat', mil: 'millet', farine: 'flour', arachide: 'groundnuts',
  arachides: 'groundnuts', sésame: 'sesame', mangue: 'mango', mangues: 'mango', gombo: 'okra', piment: 'chili',
  piments: 'chili', manioc: 'cassava', datte: 'dates', dattes: 'dates', pastèque: 'watermelon', pasteque: 'watermelon',
  haricots: 'beans', karité: 'shea', karite: 'shea', bissap: 'hibiscus', karkanji: 'hibiscus', oseille: 'hibiscus',
  légumes: 'vegetables', céréales: 'grains', baobab: 'baobab',
  سمك: 'fish', عسل: 'honey', طماطم: 'tomatoes', بصل: 'onions', حليب: 'milk', بيض: 'eggs', لحم: 'beef', دخن: 'millet',
  فول: 'groundnuts', سمسم: 'sesame', مانجو: 'mango', بامية: 'okra', شطة: 'chili', فلفل: 'chili', تمر: 'dates',
  بطيخ: 'watermelon', كركدي: 'hibiscus', خضار: 'vegetables', ماعز: 'goat'
};

const MAX_PRICE_PATTERN = /(?:under|below|less than|max(?:imum)?|moins de|sous|أقل من)\s*(\d[\d\s.,]*)/i;

/** Extracts catalog search words and an optional price ceiling from a free-text question. */
export function parseCatalogQuestion(text) {
  const priceMatch = text.match(MAX_PRICE_PATTERN);
  const maxPrice = priceMatch ? Number(priceMatch[1].replace(/[^\d]/g, '')) || undefined : undefined;
  const words = [
    ...new Set(
      text
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .map((word) => TRANSLATIONS[word] || word)
        .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
    )
  ].slice(0, 5);
  return { words, maxPrice };
}

/** Answers a product question from the catalog alone, or returns null if nothing matches. */
export async function catalogFallback(text) {
  const { words, maxPrice } = parseCatalogQuestion(text);
  if (!words.length) return null;
  const products = await searchProducts({ query: words.join(' '), maxPrice });
  if (!products.length) return null;
  const count = products.length === 1 ? 'is 1 listing' : `are ${products.length} listings`;
  return {
    reply: `The AI assistant is unavailable right now, but here ${count} matching your question. Tap one to see details and order.`,
    products,
    degraded: true
  };
}

/** A model failed to produce an answer; `reason` is the HTTP status, 'timeout', 'network', 'aborted' or 'empty'. */
class ModelFailure extends Error {
  constructor(model, reason, detail = '') {
    super(`Gemini model ${model} failed (${reason})`);
    this.reason = reason;
    this.detail = detail;
  }
}

const failureFromError = (model, err) =>
  new ModelFailure(model, { TimeoutError: 'timeout', AbortError: 'aborted' }[err.name] || 'network', err.message);

async function callGemini(model, contents, deadline, signal) {
  const timeLeft = deadline - Date.now();
  if (timeLeft < MIN_ATTEMPT_MS) throw new ModelFailure(model, 'timeout');

  let response;
  try {
    response = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.gemini.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        tools: [{ functionDeclarations: [SEARCH_TOOL] }],
        // Gemini 3 models are tuned for their default temperature; minimal thinking keeps replies quick.
        generationConfig: { thinkingConfig: { thinkingLevel: 'minimal' } }
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeLeft)])
    });
  } catch (err) {
    throw failureFromError(model, err);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    // Google reports a bad key as 400 API_KEY_INVALID; treat it like 401 so we stop retrying.
    const reason = response.status === 400 && /API_KEY_INVALID|API key not valid/i.test(detail) ? 401 : response.status;
    throw new ModelFailure(model, reason, detail.slice(0, 500));
  }
  try {
    return await response.json();
  } catch (err) {
    throw failureFromError(model, err);
  }
}

// Gemini expects the conversation to open with a user turn and alternate roles, so drop any
// leading assistant turns and merge back-to-back turns from the same side (e.g. after a failed reply).
function toGeminiContents(history, userName) {
  const contents = [];
  for (const m of history.slice(history.findIndex((entry) => entry.role === 'user'))) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const previous = contents.at(-1);
    if (previous?.role === role) previous.parts.push({ text: m.content });
    else contents.push({ role, parts: [{ text: m.content }] });
  }
  if (userName) {
    contents[0].parts.unshift({ text: `(The user's name is ${userName}.)` });
  }
  return contents;
}

/** Answers one user turn with a single model, running product searches the model asks for. */
async function answerWith(model, baseContents, deadline, signal) {
  const contents = [...baseContents];
  const seenProducts = new Map();

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const data = await callGemini(model, contents, deadline, signal);
    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);

    if (calls.length === 0 || round === MAX_TOOL_ROUNDS) {
      const text = parts
        .filter((p) => p.text && !p.thought)
        .map((p) => p.text)
        .join('')
        .trim();
      if (text) return { reply: text, products: [...seenProducts.values()] };
      if (candidate?.finishReason === 'SAFETY') {
        return { reply: "Sorry, I can't help with that. Ask me about products or farming.", products: [] };
      }
      throw new ModelFailure(model, 'empty', `finishReason: ${candidate?.finishReason}`);
    }

    // Keep the model's turn intact (including its thought signatures) before answering its calls.
    contents.push(candidate.content);
    const responses = [];
    for (const { functionCall } of calls) {
      let result;
      if (functionCall.name === 'search_products') {
        const products = await searchProducts(functionCall.args || {});
        for (const p of products) seenProducts.set(p.id, p);
        result = { products, count: products.length };
      } else {
        result = { error: `Unknown tool ${functionCall.name}` };
      }
      responses.push({ functionResponse: { name: functionCall.name, response: result } });
    }
    contents.push({ role: 'user', parts: responses });
  }

  throw new ModelFailure(model, 'empty', 'too many tool rounds');
}

function userFacingError(reasons) {
  if (reasons.some((r) => r === 401 || r === 403)) {
    return new HttpError(503, 'The assistant is unavailable right now. Please try again later.');
  }
  if (reasons.every((r) => r === 429)) {
    return new HttpError(429, 'The assistant has reached its usage limit for now. Please try again later.');
  }
  if (reasons.every((r) => r === 'empty')) {
    return new HttpError(502, 'The assistant could not answer that. Please try rephrasing your question.');
  }
  if (reasons.includes('timeout')) {
    return new HttpError(504, 'The assistant is taking too long to answer. Please try again.');
  }
  return new HttpError(503, 'The assistant is very busy right now. Please try again in a moment.');
}

/**
 * Runs a chat turn. `history` is [{ role: 'user' | 'assistant', content }], ending with the user's message.
 * Returns the reply text plus any products the assistant looked at, so the UI can show them as cards.
 *
 * Models are tried in configured order. The next model starts when the current one fails (overloaded,
 * out of free quota, retired) or is still busy after `timings.hedgeAfterMs`. Every model answers the turn
 * from scratch, so thought signatures never cross models. The first answer wins; the rest are cancelled.
 */
export function runAssistant(history, { userName } = {}) {
  if (!config.gemini.apiKey) {
    throw new HttpError(503, 'The assistant is not set up yet. Add GEMINI_API_KEY to the server environment.', {
      code: 'not_configured'
    });
  }

  const baseContents = toGeminiContents(history, userName);
  const deadline = Date.now() + timings.turnBudgetMs;
  const models = config.gemini.models;

  return new Promise((resolve, reject) => {
    const controllers = [];
    const reasons = [];
    let nextIndex = 0;
    let running = 0;
    let settled = false;
    let hedgeTimer;

    const settle = (outcome, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      for (const controller of controllers) controller.abort();
      outcome(value);
    };

    // Starts the next model, if any is left and there is time; returns whether one started.
    const launchNext = () => {
      clearTimeout(hedgeTimer);
      if (settled || nextIndex >= models.length || deadline - Date.now() < MIN_ATTEMPT_MS) return false;

      const model = models[nextIndex++];
      const controller = new AbortController();
      const startedAt = Date.now();
      controllers.push(controller);
      running += 1;
      hedgeTimer = setTimeout(launchNext, timings.hedgeAfterMs);

      answerWith(model, baseContents, deadline, controller.signal).then(
        (result) => {
          if (!settled && !config.isTest) console.log(`Assistant answered with ${model} in ${Date.now() - startedAt} ms`);
          settle(resolve, result);
        },
        (err) => {
          running -= 1;
          if (settled) return;
          if (!(err instanceof ModelFailure)) return settle(reject, err);
          reasons.push(err.reason);
          console.error(`${err.message}${err.detail ? `: ${err.detail.replace(/\s+/g, ' ')}` : ''}`);
          // A rejected key fails the same way on every model.
          if (err.reason === 401 || err.reason === 403) return settle(reject, userFacingError(reasons));
          if (!launchNext() && running === 0) settle(reject, userFacingError(reasons));
        }
      );
      return true;
    };

    launchNext();
  });
}
