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

function getTraceContext(): { trace_id: string; span_id: string } | undefined {
  const span = tracer.scope().active();
  if (!span) return undefined;
  const ctx = span.context();
  return {
    trace_id: ctx.toTraceId(),
    span_id: ctx.toSpanId(),
  };
}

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
  if (level === 'error') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
}

export const logger = {
  debug: (message: string, context?: LogContext) => log('debug', message, context),
  info: (message: string, context?: LogContext) => log('info', message, context),
  warn: (message: string, context?: LogContext) => log('warn', message, context),
  error: (message: string, context?: LogContext) => log('error', message, context),
};
