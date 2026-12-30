const buckets = new Map();
let lastCleanupAt = Date.now();

const cleanupExpiredBuckets = (now) => {
  if (now - lastCleanupAt < 60_000) return;
  lastCleanupAt = now;

  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
};

export const createRateLimiter = ({
  windowMs = 60_000,
  max = 30,
  keyPrefix = "global",
  message = "Too many requests. Please wait a moment and try again.",
} = {}) => {
  return (req, res, next) => {
    const now = Date.now();
    cleanupExpiredBuckets(now);

    const identity = req.user?._id?.toString() || req.user?.clerkId || req.ip || "anonymous";
    const key = `${keyPrefix}:${identity}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (existing.count >= max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message,
        error: message,
      });
    }

    existing.count += 1;
    return next();
  };
};
