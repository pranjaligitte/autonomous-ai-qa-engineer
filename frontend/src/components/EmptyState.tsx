import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="rounded-xl border border-white/10 bg-[#131722] p-10 text-center flex flex-col items-center">
      <div className="h-11 w-11 rounded-xl bg-[#1B2230] border border-white/10 flex items-center justify-center text-[#8B7CFF] mb-4">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-[#F3F4F6] mb-1">{title}</h3>
      <p className="text-sm text-[#9CA3AF] max-w-md mb-5">{description}</p>
      {action}
    </div>
  );
};
