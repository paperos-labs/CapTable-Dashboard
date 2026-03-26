import { Outlet } from 'react-router-dom';
import AppSidebar from './AppSidebar';
import type { MeResponse } from '../../types';

interface Props {
  me: MeResponse | null;
}

export default function AppLayout({ me }: Props) {
  return (
    <div className="min-h-screen bg-background flex">
      <AppSidebar me={me} />
      <main className="flex-1 pl-64">
        <div className="p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
