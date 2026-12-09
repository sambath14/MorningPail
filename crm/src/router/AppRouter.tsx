import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { Login } from '../screens/Login/Login';
import { Dashboard } from '../screens/Dashboard/Dashboard';
import { TomorrowDemand } from '../screens/TomorrowDemand/TomorrowDemand';
import { Customers } from '../screens/Customers/Customers';
import { CustomerDetails } from '../screens/CustomerDetails/CustomerDetails';
import { Riders } from '../screens/Riders/Riders';
import { RiderDetails } from '../screens/RiderDetails/RiderDetails';
import { Products } from '../screens/Products/Products';
import { ProductPage } from '../screens/ProductPage/ProductPage';
import { Offers } from '../screens/Offers/Offers';
import { OfferPage } from '../screens/OfferPage/OfferPage';
import { Payments } from '../screens/Payments/Payments';
import { Support } from '../screens/Support/Support';
import { ComplaintDetails } from '../screens/ComplaintDetails/ComplaintDetails';
import { Configure } from '../screens/Configure/Configure';
import { Orders } from '../screens/Orders/Orders';
import { OrderDetails } from '../screens/OrderDetails/OrderDetails';
import { Subscriptions } from '../screens/Subscriptions/Subscriptions';

export function AppRouter() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/tomorrow-demand" element={<TomorrowDemand />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CustomerDetails />} />
          <Route path="/riders" element={<Riders />} />
          <Route path="/riders/:id" element={<RiderDetails />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductPage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/products/:id/edit" element={<ProductPage />} />
          <Route path="/offers" element={<Offers />} />
          <Route path="/offers/new" element={<OfferPage />} />
          <Route path="/offers/:id/edit" element={<OfferPage />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetails />} />
          <Route path="/subscriptions" element={<Subscriptions />} />
          <Route path="/support" element={<Support />} />
          <Route path="/support/:id" element={<ComplaintDetails />} />
          <Route path="/configure" element={<Configure />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </HashRouter>
  );
}
