import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { assistantLimiter } from '../middleware/rateLimit.js';
import { catalogFallback, runAssistant } from '../services/assistant.js';

const router = Router();

const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000)
      })
    )
    .min(1)
    .max(20)
    .refine((messages) => messages.at(-1).role === 'user', 'The last message must be from the user')
});

router.post('/chat', assistantLimiter, optionalAuth, async (req, res) => {
  const { messages } = chatSchema.parse(req.body);
  try {
    res.json(await runAssistant(messages, { userName: req.user?.name }));
  } catch (err) {
    // When Gemini is down, busy or not configured, still answer product questions from the catalog.
    if (!(err instanceof HttpError)) throw err;
    const fallback = await catalogFallback(messages.at(-1).content);
    if (!fallback) throw err;
    res.json(fallback);
  }
});

export default router;
