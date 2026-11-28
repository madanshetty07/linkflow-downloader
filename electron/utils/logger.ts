import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

let logFilePath: string | null = null;

function ensureLogFile(): string | null {
  if (logFilePath) return logFilePath;
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    logFilePath = path.join(dir, 'linkflow.log');
    return logFilePath;
  } catch {
    return null;
  }
}

function writeLog(level: 'INFO' | 'WARN' | 'ERROR', scope: string, message: string, meta?: unknown): void {
  const ts = new Date().toISOString();
  const suffix = meta !== undefined ? ` ${safeStringify(meta)}` : '';
  const line = `[${ts}] [${level}] [${scope}] ${message}${suffix}\n`;
  if (level === 'ERROR') {
    console.error(line.trimEnd());
  } else if (level === 'WARN') {
    console.warn(line.trimEnd());
  } else {
    console.log(line.trimEnd());
  }
  const file = ensureLogFile();
  if (file) {
    try {
      fs.appendFileSync(file, line, 'utf8');
    } catch {
      // Ignore file log failures
    }
  }
}

function safeStringify(value: unknown): string {
  try {
    if (value instanceof Error) {
      return JSON.stringify({ name: value.name, message: value.message });
    }
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export const logger = {
  info: (scope: string, message: string, meta?: unknown) => writeLog('INFO', scope, message, meta),
  warn: (scope: string, message: string, meta?: unknown) => writeLog('WARN', scope, message, meta),
  error: (scope: string, message: string, meta?: unknown) => writeLog('ERROR', scope, message, meta),
};
