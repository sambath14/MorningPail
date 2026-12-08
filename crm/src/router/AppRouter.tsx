import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

function PlaceholderScreen({ title }: { title: string }) {
  return (
    <div className="min-h-screen bg-canvas p-8 text-ink">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-ink-muted">Screen implementation pending.</p>
    </div>
  );
}

export function AppRouter() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<PlaceholderScreen title="Login" />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<PlaceholderScreen title="Dashboard" />} />
          <Route path="/tomorrow-demand" element={<PlaceholderScreen title="Tomorrow's Demand" />} />
          <Route path="/customers" element={<PlaceholderScreen title="Customers" />} />
          <Route path="/customers/:id" element={<PlaceholderScreen title="Customer Details" />} />
          <Route path="/riders" element={<PlaceholderScreen title="Riders" />} />
          <Route path="/riders/:id" element={<PlaceholderScreen title="Rider Details" />} />
          <Route path="/products" element={<PlaceholderScreen title="Products" />} />
          <Route path="/offers" element={<PlaceholderScreen title="Offers" />} />
          <Route path="/payments" element={<PlaceholderScreen title="Payments" />} />
          <Route path="/support" element={<PlaceholderScreen title="Support" />} />
          <Route path="/support/:id" element={<PlaceholderScreen title="Complaint Details" />} />
          <Route path="/configure" element={<PlaceholderScreen title="Configure" />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </HashRouter>
  );
}
