import { dispatchCalculation } from '../../src/engine/dispatch';

interface VercelLikeRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
}

export default function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }
  const rawEngine = req.query?.engine;
  const engine = Array.isArray(rawEngine) ? rawEngine[0] : rawEngine;
  if (!engine) {
    res.status(400).json({ error: 'Missing calculation engine parameter.' });
    return;
  }
  const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const result = dispatchCalculation(engine, payload);
  res.status(result.status).json(result.body);
}
