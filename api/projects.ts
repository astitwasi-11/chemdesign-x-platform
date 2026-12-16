interface VercelLikeRequest {
  method?: string;
  body?: unknown;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
}

export default function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method === 'GET') {
    res.status(200).json({ projects: [] });
    return;
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    res.status(200).json({ project: body });
    return;
  }
  res.status(405).json({ error: 'Method not allowed' });
}
