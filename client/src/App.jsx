import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import { Spinner } from './components/ui';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { ToastProvider } from './context/ToastContext';
import Marketplace from './pages/Marketplace';

const ProductPage = lazy(() => import('./pages/ProductPage'));
const SellerPage = lazy(() => import('./pages/SellerPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const OrderDetail = lazy(() => import('./pages/OrderDetail'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const ListingForm = lazy(() => import('./pages/ListingForm'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AboutPage = lazy(() => import('./pages/AboutPage'));

const guard = (element, roles) => <RequireAuth roles={roles}>{element}</RequireAuth>;

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <RealtimeProvider>
              <Suspense fallback={<Spinner className="py-32" />}>
                <Routes>
                  <Route element={<Layout />}>
                    <Route index element={<Marketplace />} />
                    <Route path="products/:id" element={<ProductPage />} />
                    <Route path="sellers/:id" element={<SellerPage />} />
                    <Route path="cart" element={<CartPage />} />
                    <Route path="checkout" element={guard(<CheckoutPage />, ['buyer', 'seller'])} />
                    <Route path="checkout/success" element={guard(<OrderConfirmation />, ['buyer', 'seller'])} />
                    <Route path="orders" element={guard(<OrdersPage />, ['buyer', 'seller'])} />
                    <Route path="orders/:id" element={guard(<OrderDetail />)} />
                    <Route path="seller" element={guard(<SellerDashboard />, ['seller'])} />
                    <Route path="seller/listings/new" element={guard(<ListingForm />, ['seller'])} />
                    <Route path="seller/listings/:id/edit" element={guard(<ListingForm />, ['seller'])} />
                    <Route path="messages" element={guard(<MessagesPage />)} />
                    <Route path="messages/:conversationId" element={guard(<MessagesPage />)} />
                    <Route path="account" element={guard(<AccountPage />)} />
                    <Route path="admin" element={guard(<AdminPage />, ['admin'])} />
                    <Route path="about" element={<AboutPage />} />
                    <Route path="login" element={<LoginPage />} />
                    <Route path="register" element={<RegisterPage />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </RealtimeProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
