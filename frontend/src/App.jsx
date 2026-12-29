import { lazy } from 'react';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { CatalogueProvider } from './context/CatalogueContext';
import { ChatProvider } from './context/ChatContext';
import { WishlistProvider } from './context/WishlistContext';
import Layout from './components/layout/Layout';
import Home from './pages/Home';
import './index.css';

const Products = lazy(() => import('./pages/Products'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Account = lazy(() => import('./pages/Account'));
const Orders = lazy(() => import('./pages/Orders'));
const OrderDetail = lazy(() => import('./pages/OrderDetail'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const Manage = lazy(() => import('./pages/Manage'));
const ManageOrders = lazy(() => import('./pages/ManageOrders'));
const AddProduct = lazy(() => import('./pages/AddProduct'));
const UpdateProduct = lazy(() => import('./pages/UpdateProduct'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <CatalogueProvider>
          <CartProvider>
            <WishlistProvider>
              <ChatProvider>
                <BrowserRouter>
                  <Layout>
                    <Routes>
                      <Route path="/" element={<Home />} />
                      <Route path="/products" element={<Products />} />
                      <Route path="/product/:id" element={<ProductDetail />} />
                      <Route path="/cart" element={<Cart />} />
                      <Route path="/checkout" element={<Checkout />} />
                      <Route path="/wishlist" element={<Wishlist />} />
                      <Route path="/account" element={<Account />} />
                      <Route path="/login" element={<Navigate to="/account" replace />} />
                      <Route path="/register" element={<Navigate to="/account" replace />} />
                      <Route path="/orders" element={<Orders />} />
                      <Route path="/orders/:orderId" element={<OrderDetail />} />
                      <Route path="/track-order" element={<TrackOrder />} />
                      <Route path="/manage" element={<Manage />} />
                      <Route path="/manage/orders" element={<ManageOrders />} />
                      <Route path="/add-product" element={<AddProduct />} />
                      <Route path="/update-product/:id" element={<UpdateProduct />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </Layout>
                </BrowserRouter>
              </ChatProvider>
            </WishlistProvider>
          </CartProvider>
        </CatalogueProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
