import React from 'react';
import type { BugSeverity, TestPriority, TestRunStatus, TestStatus } from '../types/qa';

type BadgeVariant = TestStatus | TestRunStatus | TestPriority | BugSeverity | string;

const styles: Record<string, string> = {
  PASSED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
  COMPLETED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
  LOW: 'bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/25',

  FAILED: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
  CRITICAL: 'bg-[#EF4444]/20 text-[#EF4444] border-[#EF4444]/40',
  HIGH: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
  ABORTED: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',

  BLOCKED: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
  INCONCLUSIVE: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
  MEDIUM: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30',
  RUNNING: 'bg-[#8B7CFF]/15 text-[#8B7CFF] border-[#8B7CFF]/30',
  QUEUED: 'bg-white/10 text-[#9CA3AF] border-white/15',
};

export const StatusBadge: React.FC<{ value: BadgeVariant; className?: string }> = ({
  value,
  className = '',
}) => {
  const key = String(value).toUpperCase();
  const colorClass = styles[key] ?? 'bg-white/10 text-[#9CA3AF] border-white/15';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${colorClass} ${className}`}
    >
      {key}
    </span>
  );
};
