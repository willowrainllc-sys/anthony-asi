import React from 'react';
import { X, Rocket } from 'lucide-react';
import { TaskPanelBody } from '../TaskPanel';
import type { ArtifactItem, TaskItem } from '../../lib/store';
import type { QuickAction } from '../TaskPanel';

interface TasksModalProps {
  open: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  artifacts: ArtifactItem[];
  onQuickAction: (a: QuickAction) => void;
  onExpandArtifact: (a: ArtifactItem) => void;
  onOpenConversation: (id: string) => void;
  onCancelTask?: (id: string) => void;
  onRetryTask?: (id: string) => void;
  onDeleteTask?: (id: string) => void;
  onRenameArtifact?: (id: string, title: string) => void;
  onDeleteArtifact?: (id: string) => void;
}

/*
 * Active Task & Resources — the agent's live work, homed in the SIDEBAR
 * (owner order, Oct 24 2026). It used to sit in the chat stream as a
 * mobile card + desktop rail; the owner moved it here so the chat front
 * stays a clean chat window. Same real content (TaskPanelBody), opened
 * from the sidebar like the Owner Deck. Opening a task's conversation
 * or firing a quick action closes the modal and returns to chat.
 */
export const TasksModal: React.FC<TasksModalProps> = ({ open, onClose, ...body }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
      data-testid="tasks-modal"
    >
      <div
        className="relative w-full max-w-2xl bg-[#070911] border border-white/30 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden text-[#F8FAFC] max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#93C5FD]" />

        <div className="flex items-center justify-between p-5 border-b border-white/15 bg-[#070911] shrink-0">
          <div className="flex items-center gap-3">
            <span
              className="w-[34px] h-[34px] flex-none rounded-full grid place-items-center"
              style={{ background: 'rgba(37,99,235,.18)', border: '1px solid rgba(59,130,246,.55)', color: '#93C5FD' }}
            >
              <Rocket size={15} />
            </span>
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#2563EB] font-semibold block">
                Anthony ASI
              </span>
              <h2 className="text-lg font-bold text-white">Active Task &amp; Resources</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-11 h-11 grid place-items-center rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close tasks"
            data-testid="tasks-modal-close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          <TaskPanelBody
            {...body}
            onQuickAction={(a) => {
              onClose();
              body.onQuickAction(a);
            }}
            onOpenConversation={(id) => {
              onClose();
              body.onOpenConversation(id);
            }}
          />
        </div>
      </div>
    </div>
  );
};
