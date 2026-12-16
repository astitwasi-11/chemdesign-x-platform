# Installation & Deployment Guide

## Prerequisites
- **Node.js**: v20.x or v22.x (verified on v22.24.0)
- **npm**: v10+

## Local Installation
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env` if needed):
   - `PORT=3000` (default server port)
3. Run engineering validation tests & TypeScript lint check:
   ```bash
   npm test
   npm run lint
   ```
4. Start the development server (Express API + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

## Production Build & Startup
```bash
npm run build
NODE_ENV=production npx tsx server.ts
```

## Troubleshooting
- **Port 3000 already in use**: Set `PORT=<available_port>` or terminate the conflicting process.
- **Project persistence**: Saved projects persist in `.data/projects.json` on the server and synchronize with browser `localStorage`.
