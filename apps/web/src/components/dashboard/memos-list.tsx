import { cn, getPriorityColorClass, formatDate } from '@/lib/utils';

interface Memo {
  id: string;
  title: string;
  content: string;
  priority: string;
  isPinned: boolean;
  createdAt: string;
}

export default function MemosList({ memos }: { memos: Memo[] }) {
  if (memos.length === 0) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-gray-400">No active memos for this station.</p>
      </div>
    );
  }

  const pinned = memos.filter((m) => m.isPinned);
  const regular = memos.filter((m) => !m.isPinned);

  return (
    <div className="card">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900">Station Memos</h2>
        <a href="/memos" className="text-xs text-orange-600 hover:text-orange-500 font-medium">
          View all
        </a>
      </div>

      <ul className="divide-y divide-gray-100">
        {[...pinned, ...regular].slice(0, 5).map((memo) => (
          <li key={memo.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              {memo.isPinned && (
                <svg
                  className="h-4 w-4 text-orange-500 flex-shrink-0 mt-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3H8v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z" />
                </svg>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-gray-900 truncate">{memo.title}</p>
                  <span
                    className={cn(
                      'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium',
                      getPriorityColorClass(memo.priority),
                    )}
                  >
                    {memo.priority}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">{memo.content}</p>
                <p className="mt-1 text-xs text-gray-400">{formatDate(memo.createdAt)}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {memos.length > 5 && (
        <div className="px-4 py-3 border-t border-gray-100 text-center">
          <a href="/memos" className="text-xs text-orange-600 hover:text-orange-500 font-medium">
            +{memos.length - 5} more memos
          </a>
        </div>
      )}
    </div>
  );
}
