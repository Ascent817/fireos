import { requireAuth } from '@/lib/auth';
import Sidebar from '@/components/dashboard/sidebar';
import TopNav from '@/components/dashboard/top-nav';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAuth();

  return (
    <div className="flex h-full">
      <Sidebar userRole={user.role} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopNav user={user} />
        <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
