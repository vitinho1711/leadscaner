import fs from 'fs';
import path from 'path';

export function createModuleLogger(dataDir) {
  const logsDir = path.join(dataDir, 'logs');
  const errorLogFile = path.join(logsDir, 'modules-error.log');

  function ensureDir() {
    try {
      if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });
    } catch {}
  }

  function writeLine(level, moduleName, message, meta = {}) {
    try {
      ensureDir();
      const entry = {
        timestamp: new Date().toISOString(),
        level,
        module: moduleName,
        message: String(message || ''),
        ...meta
      };
      fs.appendFileSync(errorLogFile, JSON.stringify(entry) + '\n', 'utf-8');
    } catch {}
  }

  return {
    error(moduleName, message, err, meta = {}) {
      console.error(`[${moduleName}] ❌ ${message}`, err?.message || err || '');
      writeLine('ERROR', moduleName, message, {
        ...meta,
        error: err?.message || (err ? String(err) : undefined)
      });
    },
    warn(moduleName, message, meta = {}) {
      console.warn(`[${moduleName}] ⚠️ ${message}`);
      writeLine('WARN', moduleName, message, meta);
    },
    info(moduleName, message, meta = {}) {
      console.log(`[${moduleName}] ℹ️ ${message}`);
      writeLine('INFO', moduleName, message, meta);
    },
    getLogPath() {
      return errorLogFile;
    }
  };
}
