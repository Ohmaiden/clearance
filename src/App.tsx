import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { OverviewPage } from '@/features/overview/OverviewPage';
import { CataloguePage } from '@/features/catalogue/CataloguePage';
import { DisputesPage } from '@/features/disputes/DisputesPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<OverviewPage />} />
        <Route path="catalogue" element={<CataloguePage />} />
        <Route path="disputes" element={<DisputesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
