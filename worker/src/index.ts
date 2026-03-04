/**
 * LiveStrikeMap Worker - Entry Point
 *
 * Express server with health endpoint + cron scheduler for OSINT data polling.
 * Deployed as a Render Web Service.
 */

import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import { logger } from './lib/logger';
import { startScheduler, stopScheduler, getLastPollTimes, getJobStatuses } from './scheduler';
import { startTelegramMonitor, stopTelegramMonitor, getTelegramStatus, setEventCallback as setTelegramEventCallback } from './pollers/telegram';
import { processRawEvents } from './processing';

const PORT = parseInt(process.env.PORT || '10000', 10);
const app = express();

// ---------------------------------------------------------------------------
// Health endpoint
// ---------------------------------------------------------------------------

app.get('/healthz', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    lastPolls: getLastPollTimes(),
    jobs: getJobStatuses(),
    telegram: getTelegramStatus(),
  });
});

// ---------------------------------------------------------------------------
// Backfill check (stub)
// ---------------------------------------------------------------------------

async function checkAndBackfill(): Promise<void> {
  // Query last poll timestamps from event_sources table
  // If gap > 30 minutes, trigger backfill for GDELT/ACLED
  logger.info('Checking for data gaps...');
  // Stub for now - will be implemented in Task 3.2/3.3
  logger.info('Backfill check complete (stub - no gaps detected)');
}

// ---------------------------------------------------------------------------
// Validate required environment variables
// ---------------------------------------------------------------------------

function validateEnv(): void {
  const required = [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
  ];

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    logger.warn('Missing environment variables (worker will start but some features may fail)', {
      missing,
    });
  }

  // Check optional Telegram env vars
  const telegramVars = ['TELEGRAM_API_ID', 'TELEGRAM_API_HASH', 'TELEGRAM_SESSION'];
  const missingTelegram = telegramVars.filter((key) => !process.env[key]);
  if (missingTelegram.length > 0) {
    logger.info('Telegram env vars not fully configured -- Telegram monitor will be disabled', {
      missing: missingTelegram,
    });
  }
}

// ---------------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------------

function setupGracefulShutdown(server: ReturnType<typeof app.listen>): void {
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);

    stopScheduler();

    // Stop Telegram monitor (async, but don't block shutdown)
    stopTelegramMonitor().catch((err) => {
      logger.error('Error stopping Telegram monitor during shutdown', err);
    });

    server.close(() => {
      logger.info('HTTP server closed');
      process.exit(0);
    });

    // Force exit after 10 seconds if graceful shutdown fails
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  logger.info('LiveStrikeMap Worker starting...', {
    nodeVersion: process.version,
    env: process.env.NODE_ENV || 'development',
  });

  validateEnv();

  // Start Express server
  const server = app.listen(PORT, () => {
    logger.info(`Health endpoint listening on port ${PORT}`, { port: PORT });
  });

  // Start cron scheduler
  startScheduler();

  // Wire Telegram events to the processing pipeline before starting monitor
  setTelegramEventCallback(async (events) => {
    const result = await processRawEvents(events);
    logger.info('Telegram events processed', {
      inserted: result.inserted,
      duplicates: result.duplicates,
      failed: result.failed,
    });
  });

  // Start Telegram real-time monitor (non-blocking, logs errors internally)
  startTelegramMonitor().catch((error) => {
    logger.error('Telegram monitor failed to start (worker continues without it)', error);
  });

  // Check for data gaps and backfill if needed
  await checkAndBackfill();

  // Setup graceful shutdown handlers
  setupGracefulShutdown(server);

  logger.info('LiveStrikeMap Worker ready');
}

main().catch((error) => {
  logger.error('Fatal error during startup', error);
  process.exit(1);
});
