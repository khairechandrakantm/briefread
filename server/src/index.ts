import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "./env.js";
import apiRouter from "./routes/api.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Trust Render's reverse proxy so rate limiting reads the real client IP
app.set("trust proxy", 1);

// Security headers (CSP allows Google Fonts and self-hosted Vite assets)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Limit body size (no client text logged anywhere)
app.use(express.json({ limit: "256kb" }));

// Rate limit /api/* per IP (skip /api/health so Render health checks never get throttled)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
  message: {
    error: "Too many requests from this IP. Please wait a few minutes and try again.",
    code: "RATE_LIMITED",
  },
});

app.use("/api", apiLimiter, apiRouter);

// Serve static Vite frontend build when available
const clientDistPath = path.resolve(__dirname, "../../../../dist/client");
const fallbackClientDist = path.resolve(process.cwd(), "dist/client");
const staticDir = fs.existsSync(clientDistPath)
  ? clientDistPath
  : fallbackClientDist;

if (fs.existsSync(staticDir)) {
  app.use(express.static(staticDir));

  // SPA fallback: serve index.html for all non-API GET routes (including /answer)
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      res.status(404).json({ error: "API endpoint not found." });
      return;
    }
    res.sendFile(path.join(staticDir, "index.html"), (err) => {
      if (err) next(err);
    });
  });
} else {
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api/")) {
      res.status(404).json({ error: "API endpoint not found." });
      return;
    }
    res
      .status(200)
      .send("VERONICA API is running. Run `npm run build` to serve the frontend.");
  });
}

// Handle JSON parse errors cleanly without logging request bodies
app.use(
  (
    err: Error & { status?: number },
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err.status === 413) {
      res.status(413).json({
        error: "Request payload is too large. Keep client text under 8,000 characters.",
        code: "PAYLOAD_TOO_LARGE",
      });
      return;
    }
    if (err instanceof SyntaxError && err.status === 400) {
      res.status(400).json({
        error: "Invalid JSON request body.",
        code: "BAD_JSON",
      });
      return;
    }
    res.status(500).json({
      error: "Unexpected server error.",
      code: "INTERNAL_ERROR",
    });
  }
);

app.listen(env.PORT, "0.0.0.0", () => {
  console.log(
    `VERONICA server listening on http://0.0.0.0:${env.PORT} (model=${env.GEMINI_MODEL}, keyConfigured=${Boolean(env.GEMINI_API_KEY)})`
  );
});
