import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'sonner';
import { api } from './store/api';
import type { MeResponse } from './types';
import AppLayout from './components/layout/AppLayout';
import WorkspaceList from './pages/WorkspaceList';
import CapTable from './pages/CapTable';
import Rounds from './pages/Rounds';
import Stakeholders from './pages/Stakeholders';
import NotFound from './pages/NotFound';

export default function App() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me()
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground text-sm">Loading…</p>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster richColors position="top-right" />
      <Routes>
        <Route element={<AppLayout me={me} />}>
          <Route index element={<WorkspaceList />} />
          <Route path="workspaces/:workspaceId" element={<CapTable />} />
          <Route path="workspaces/:workspaceId/rounds" element={<Rounds />} />
          <Route path="workspaces/:workspaceId/stakeholders" element={<Stakeholders />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
