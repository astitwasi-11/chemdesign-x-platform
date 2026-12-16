interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
}

export default function handler(_req: unknown, res: VercelLikeResponse) {
  res.status(200).json({
    status: 'ok',
    service: 'CHEMDESIGN X Engineering Engine',
    timestamp: new Date().toISOString(),
  });
}
