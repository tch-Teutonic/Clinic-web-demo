import rateLimit from 'express-rate-limit';
import { LRUCache } from 'lru-cache';

// In-memory token tracker per IP (Vercel functions are ephemeral, but good enough for demo)
const tokenUsage = new LRUCache({ max: 500, maxAge: 1000 * 60 * 60 * 24 }); // 24h

const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // max 5 requests per minute per IP
  keyGenerator: (req) => req.headers['x-forwarded-for'] || req.socket.remoteAddress,
  handler: (req, res) => res.status(429).json({ error: 'Too many messages. Please wait a moment.' })
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // Apply rate limiting (using a manual wrapper because Vercel doesn't support middleware directly)
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const now = Date.now();
  const userLimit = tokenUsage.get(ip) || { count: 0, tokens: 0, reset: now + 60*1000 };
  if (now > userLimit.reset) { userLimit.count = 0; userLimit.tokens = 0; userLimit.reset = now + 60*1000; }
  if (userLimit.count >= 5) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait.' });
  }

  const { message, history } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  // Token consumption estimation (rough: 4 chars ≈ 1 token)
  const approxTokens = (message.length + (history || []).reduce((acc, m) => acc + (m.content?.length || 0), 0)) / 4;
  const totalTokensToday = userLimit.tokens + approxTokens;
  if (totalTokensToday > 8000) { // daily limit per IP
    return res.status(429).json({ error: 'Daily token limit reached. Try again tomorrow.' });
  }

  // Update usage
  userLimit.count++;
  userLimit.tokens = totalTokensToday;
  tokenUsage.set(ip, userLimit);

  const API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!API_KEY) return res.status(500).json({ error: 'Server misconfigured' });

  const messages = history || [];
  messages.push({ role: 'user', content: message });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 500,
        system: "You are a helpful assistant for Wellness Clinic. Answer questions about services, hours (Mon-Fri 8-18, Sat 9-13), location, appointments. Be concise and warm.",
        messages: messages
      })
    });
    const data = await response.json();
    const reply = data.content?.[0]?.text || 'Sorry, I could not process that.';
    return res.status(200).json({ reply });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'AI service error' });
  }
}