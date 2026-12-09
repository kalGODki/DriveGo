export type DiagnosticLevel =
  | 'INFO'
  | 'SUCCESS'
  | 'WARNING'
  | 'ERROR';

export type DiagnosticArea =
  | 'APP'
  | 'DATABASE'
  | 'MAP'
  | 'LOCATION'
  | 'AUTH'
  | 'NAVIGATION';

export type DiagnosticEntry = {
  time: string;
  area: DiagnosticArea;
  level: DiagnosticLevel;
  message: string;
  details?: unknown;
};

const MAX_LOGS = 200;

const diagnosticLogs: DiagnosticEntry[] = [];

export function logDiagnostic(
  area: DiagnosticArea,
  level: DiagnosticLevel,
  message: string,
  details?: unknown,
) {
  const entry: DiagnosticEntry = {
    time: new Date().toLocaleTimeString(),
    area,
    level,
    message,
    details,
  };

  diagnosticLogs.push(entry);

  if (diagnosticLogs.length > MAX_LOGS) {
    diagnosticLogs.shift();
  }

  const prefix = `[DriveGo][${area}][${level}]`;

  switch (level) {
    case 'ERROR':
      console.error(prefix, message, details ?? '');
      break;

    case 'WARNING':
      console.warn(prefix, message, details ?? '');
      break;

    case 'SUCCESS':
      console.log('✅', prefix, message, details ?? '');
      break;

    default:
      console.log('ℹ️', prefix, message, details ?? '');
  }
}

export function getDiagnosticLogs(): DiagnosticEntry[] {
  return [...diagnosticLogs];
}

export function clearDiagnosticLogs(): void {
  diagnosticLogs.length = 0;
}