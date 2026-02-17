import fs from 'fs';
import path from 'path';
import tracer from 'dd-trace';

export interface LogContext {
  [key: string]: unknown;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

let currentLevel: LogLevel = 'info';

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}

// ── File writer with size-based rotation ─────────────────────────

class FileWriter {
  private fd: number;
  private currentSize: number;
  private readonly filePath: string;
  private readonly maxBytes: number;
  private readonly maxFiles: number;

  constructor(dir: string, maxSizeMb: number, maxFiles: number) {
    fs.mkdirSync(dir, { recursive: true });
    this.filePath = path.join(dir, 'worker.log');
    this.maxBytes = maxSizeMb * 1024 * 1024;
    this.maxFiles = maxFiles;

    // Resume from current file size if it already exists
    this.currentSize = 0;
    try {
      this.currentSize = fs.statSync(this.filePath).size;
    } catch {
      // File doesn't exist yet, start from 0
    }

    this.fd = fs.openSync(this.filePath, 'a');
  }

  write(line: string): void {
    try {
      const buf = Buffer.from(line + '\n');
      fs.writeSync(this.fd, buf);
      this.currentSize += buf.length;

      if (this.currentSize >= this.maxBytes) {
        this.rotate();
      }
    } catch {
      // Never let file I/O errors crash the worker
    }
  }

  private rotate(): void {
    fs.closeSync(this.fd);

    // Delete the oldest rotated file
    const oldest = `${this.filePath}.${this.maxFiles}`;
    try {
      fs.unlinkSync(oldest);
    } catch {
      // File may not exist
    }

    // Shift: worker.log.4 → .5, worker.log.3 → .4, ...
    for (let i = this.maxFiles - 1; i >= 1; i--) {
      const from = `${this.filePath}.${i}`;
      const to = `${this.filePath}.${i + 1}`;
      try {
        fs.renameSync(from, to);
      } catch {
        // File may not exist
      }
    }

    // worker.log → worker.log.1
    try {
      fs.renameSync(this.filePath, `${this.filePath}.1`);
    } catch {
      // File may not exist
    }

    this.fd = fs.openSync(this.filePath, 'a');
    this.currentSize = 0;
  }

  close(): void {
    try {
      fs.closeSync(this.fd);
    } catch {
      // Already closed or invalid fd
    }
  }
}

// ── File logging lifecycle ───────────────────────────────────────

let fileWriter: FileWriter | null = null;

export function initFileLogging(opts: {
  logDir: string;
  logMaxSizeMb: number;
  logMaxFiles: number;
}): void {
  fileWriter = new FileWriter(opts.logDir, opts.logMaxSizeMb, opts.logMaxFiles);
}

export function shutdownFileLogging(): void {
  fileWriter?.close();
  fileWriter = null;
}

// ── Trace context for log-trace correlation ──────────────────────

function getTraceContext(): { trace_id: string; span_id: string } | undefined {
  const span = tracer.scope().active();
  if (!span) return undefined;
  const ctx = span.context();
  return {
    trace_id: ctx.toTraceId(),
    span_id: ctx.toSpanId(),
  };
}

// ── Core log function ────────────────────────────────────────────

function log(level: LogLevel, message: string, context?: LogContext): void {
  if (LOG_LEVEL_PRIORITY[level] < LOG_LEVEL_PRIORITY[currentLevel]) return;

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...context,
  };

  const traceCtx = getTraceContext();
  if (traceCtx) {
    entry.dd = {
      trace_id: traceCtx.trace_id,
      span_id: traceCtx.span_id,
      service: process.env.DD_SERVICE || 'webcam-capture-worker',
      env: process.env.DD_ENV || '',
      version: process.env.DD_VERSION || '',
    };
  }

  const line = JSON.stringify(entry);

  // Always write to stdout/stderr
  if (level === 'error') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }

  // Write to file if file logging is enabled
  fileWriter?.write(line);
}

// ── Public API ───────────────────────────────────────────────────

export const logger = {
  debug: (message: string, context?: LogContext) => log('debug', message, context),
  info: (message: string, context?: LogContext) => log('info', message, context),
  warn: (message: string, context?: LogContext) => log('warn', message, context),
  error: (message: string, context?: LogContext) => log('error', message, context),
};
