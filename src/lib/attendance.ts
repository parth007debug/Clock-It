export interface Subject {
  id: string;
  name: string;
  code?: string;
  attended: number;
  total: number;
  target_percentage: number;
}

export interface AttendanceStatus {
  percentage: number;
  isSafe: boolean;
  safeToSkip: number;
  neededToRecover: number;
  statusColor: 'emerald' | 'amber' | 'rose';
}

export function calculateAttendance(
  attended: number,
  total: number,
  targetPct: number = 85
): AttendanceStatus {
  if (total <= 0) {
    return {
      percentage: 100,
      isSafe: true,
      safeToSkip: 0,
      neededToRecover: 0,
      statusColor: 'emerald',
    };
  }

  const p = targetPct / 100;
  const currentRatio = attended / total;
  const percentage = Number((currentRatio * 100).toFixed(1));

  if (currentRatio >= p) {
    const safeToSkip = Math.max(0, Math.floor((attended - p * total) / p));
    return {
      percentage,
      isSafe: true,
      safeToSkip,
      neededToRecover: 0,
      statusColor: safeToSkip === 0 ? 'amber' : 'emerald',
    };
  }

  const neededToRecover =
    p >= 1 ? Infinity : Math.max(1, Math.ceil((p * total - attended) / (1 - p)));

  return {
    percentage,
    isSafe: false,
    safeToSkip: 0,
    neededToRecover,
    statusColor: 'rose',
  };
}
