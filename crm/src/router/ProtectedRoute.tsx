import { Navigate, Outlet } from 'react-router-dom';
import { TOKEN_KEY } from '../utils/constants';

export function ProtectedRoute() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
