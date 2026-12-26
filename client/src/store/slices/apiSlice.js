import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  prepareHeaders: (headers, { getState, endpoint }) => {
    const userToken = getState().auth?.userInfo?.token;
    const sellerToken = getState().sellerAuth?.sellerInfo?.token;
    const adminToken = getState().adminAuth?.adminInfo?.token;

    const endpointLower = endpoint?.toLowerCase() || '';
    const isAdminAction = endpointLower.includes('admin');
    const isSellerAction = endpointLower.includes('seller') || endpointLower.includes('upload');

    let token = userToken;
    if (isAdminAction && adminToken) {
      token = adminToken;
    } else if (isSellerAction && sellerToken) {
      token = sellerToken;
    } else if (!userToken && sellerToken) {
      token = sellerToken;
    } else if (!userToken && !sellerToken && adminToken) {
      token = adminToken;
    }

    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }

    return headers;
  },
});

const PUBLIC_AUTH_ENDPOINTS = new Set([
  'login',
  'register',
  'googleAuth',
  'sellerLogin',
  'sellerGoogleLogin',
  'sellerGoogleIdentity',
  'sellerRegister',
  'adminLogin',
  'adminGoogleLogin',
]);

// Clear expired/revoked credentials on 401 for authenticated endpoints (avoids logout during invalid login attempts)
const baseQuery = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result?.error?.status === 401 && !PUBLIC_AUTH_ENDPOINTS.has(api.endpoint)) {
    const endpointLower = String(api.endpoint || '').toLowerCase();
    if (endpointLower.includes('admin')) {
      api.dispatch({ type: 'adminAuth/adminLogout' });
    } else if (endpointLower.includes('seller') || endpointLower.includes('upload')) {
      api.dispatch({ type: 'sellerAuth/logoutSeller' });
    } else {
      api.dispatch({ type: 'auth/logout' });
    }
  }

  return result;
};

export const apiSlice = createApi({
  baseQuery,
  tagTypes: [
    'Product',
    'Order',
    'User',
    'seller',
    'SellerProduct',
    'SellerOrder',
    'AdminSeller',
    'AdminUser',
    'AdminOrder',
    'AdminFinance',
    'AdminSupport',
  ],
  endpoints: () => ({}),
});
