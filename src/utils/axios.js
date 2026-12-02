import axios from 'axios';
import { mutate as swrMutate } from 'swr';

import { HOST_API } from 'src/config-global';

// ----------------------------------------------------------------------

const axiosInstance = axios.create({ baseURL: HOST_API });
axiosInstance.interceptors.response.use(
  (res) => res,
  (error) => {
    // Only log server errors (not network/connection errors which spam the console)
    if (error.response) {
      console.error('Axios error intercepted:', {
        status: error.response.status,
        data: error.response.data,
        url: error.config?.url,
      });
    }

    // Check for 401 status and redirect to login (skip for auth endpoints)
    if (error.response?.status === 401) {
      const url = error.config?.url || '';
      const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/signup');

      if (!isAuthEndpoint) {
        // Clear session data
        localStorage.removeItem('accessToken');
        localStorage.removeItem('zaity-user-info');
        // Clear SWR cache so next user doesn't see stale data
        swrMutate(() => true, undefined, { revalidate: false });

        // Redirect to login
        window.location.href = '/auth/jwt/login';
      }
    }

    // Handle 403 PHONE_NOT_VERIFIED — emit event for UI to show OTP modal
    if (error.response?.status === 403 && error.response?.data?.error?.code === 'PHONE_NOT_VERIFIED') {
      window.dispatchEvent(new CustomEvent('phone-not-verified'));
      return Promise.reject(error.response.data);
    }

    // Handle 422 validation errors explicitly
    if (error.response?.status === 422) {
      const errorData = error.response?.data || {
        message: 'Validation error',
        errors: {}
      };
      // Ensure we reject with the error data so show_error can handle it
      console.error('422 Validation Error:', errorData);
      return Promise.reject(errorData);
    }

    // Network error — no response from server (offline / server down)
    if (!error.response) {
      return Promise.reject({ isNetworkError: true });
    }

    // Throw the error with consistent structure for all other errors
    const errorData = error.response?.data || { message: 'Something went wrong' };
    if (error.response?.status) {
      errorData.status = error.response.status;
    }
    return Promise.reject(errorData);
  }
);

// Add a request interceptor
axiosInstance.interceptors.request.use(
  (config) => {
    const lang = localStorage.getItem('i18nextLng') || 'ar';
    config.headers['Accept-Language'] = lang;
    config.headers['Accept'] = 'application/json';
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ----------------------------------------------------------------------

export default axiosInstance;

// ----------------------------------------------------------------------

export const fetcher = async (args) => {
  const [url, config] = Array.isArray(args) ? args : [args];
  const res = await axiosInstance.get(url, { ...config });
  return res.data;
};

// ----------------------------------------------------------------------


export const api_version = "v1"


export const endpoints = {
  chat: '/api/chat',
  kanban: '/api/kanban',
  calendar: '/api/calendar',
  auth: {
    me: `/auth/me`,
    login: `/auth/login`,
    register: `/auth/signup`,
    changePassword: `/auth/changePassword`,
    changePasswordByAdmin: `/auth/changePasswordByAdmin`,
    sendOtp: `/auth/send-otp`,
    verifyOtp: `/auth/verify-otp`,
    resendOtp: `/auth/resend-otp`,
  },
  storeSetup: {
    basics: `/store/setup/basics`,
    branding: `/store/setup/branding`,
    categories: `/store/setup/categories`,
    status: `/store/setup/status`,
  },
  categories: {
    root: `/categories`,
  },
  product: {
    root: '/products',
    list: '/product/list',
    details:(id)=> `/product/${id}`,
    update:(id)=> `/products/${id}/update`,
    delete:(id)=> `/products/${id}`,
    assets:(id)=> `/products/${id}/assets`,
    deploy:(id)=> `/products/${id}/deploy`,
    unpublish:(id)=> `/products/${id}/unpublish`,
    orders:(id)=> `/products/${id}/orders`,
    updateOrdersStatus:(product_id,order_id)=> `/products/${product_id}/orders/${order_id}/status`,
    search: '/product/search',
  },
  order: {
    root: '/orders',
  },
  utils: { values: '/values' },
  media: { root: '/media' },
  inventory: {
    root: '/inventory',
    lowStock: '/inventory/low-stock',
    tracking: (id) => `/inventory/${id}/tracking`,
    transactions: (id) => `/inventory/${id}/transactions`,
    items: (id) => `/inventory/${id}/items`,
    itemTracking: (inventoryId, itemId) => `/inventory/${inventoryId}/items/${itemId}/tracking`,
  },
  settings: {
    mainspecs: '/main-specs',
    items: (slug)=>`/${slug}`,
    categories: '/categories',
    categoriesList: '/categories/list',
    categoriesSettings: '/categories/settings',
    visibility: '/system-settings/visibility',
    wilayas: '/wilayas',
    communes: '/communes',
  },
  users: {
    root: '/auth/registerCompanyEmployeer',
    users: '/users',
    roles: '/roles',
    deleteRole: (id) => `/roles/${id}/delete`,
    banUser : (id)=> `users/${id}/ban`,
    activateUser : (id)=> `users/${id}/activate`,
    permissions: '/permissions',
    user_permissions: '/auth/permissions',
    visibility: '/system-settings/visibility',
  },
  statistics: {
    root: '/attachments',
  },
  analytics: {
    visits: '/analytics/visits',
    overview: '/analytics/overview',
    traffic: '/analytics/traffic',
    funnel: '/analytics/funnel',
    topProducts: '/analytics/top-products',
    capabilities: '/analytics/capabilities',
    trafficSources: '/analytics/traffic-sources',
    conversion: '/analytics/conversion',
    ordersGeography: '/analytics/orders-geography',
    cartAbandonment: '/analytics/cart-abandonment',
    customerInsights: '/analytics/customer-insights',
    deliveryPerformance: '/analytics/delivery-performance',
    revenueBreakdown: '/analytics/revenue-breakdown',
    export: '/analytics/export',
    deviceBreakdown: '/analytics/device-breakdown',
    visitorTypes: '/analytics/visitor-types',
    landingPages: '/analytics/landing-pages',
    bounceRate: '/analytics/bounce-rate',
    sessionDuration: '/analytics/session-duration',
    aov: '/analytics/aov',
  },
  productCosts: {
    list: (productId) => `/products/${productId}/costs`,
    create: (productId) => `/products/${productId}/costs`,
    bulk: (productId) => `/products/${productId}/costs/bulk`,
    update: (productId, costId) => `/products/${productId}/costs/${costId}`,
    delete: (productId, costId) => `/products/${productId}/costs/${costId}`,
  },
  profitability: {
    store: '/analytics/profitability',
    products: '/analytics/profitability/products',
    product: (id) => `/analytics/profitability/products/${id}`,
    campaigns: '/analytics/profitability/campaigns',
    channels: '/analytics/profitability/channels',
    channel: (ch) => `/analytics/profitability/channels/${ch}`,
  },

  store: {
    logo: '/store/logo',
    root: '/store',
    slug: (slug)=>`/stores/${slug}`,
  },
  layouts: {
    home: '/layouts/home',
    page: (page) => `/layouts/${page}`,
    homeSection: (id) => `/layouts/home/sections/${id}`,
    catalog: '/sections-catalog',
  },
  shipping: {
    providers: '/shipping/providers',
    connections: '/shipping/connections',
    updateConnection: (connectionId) => `/shipping/connections/${connectionId}`,
    validateConnection: (connectionId) => `/shipping/connections/${connectionId}/validate`,
    setDefaultConnection: (connectionId) => `/shipping/connections/${connectionId}/set-default`,
    webhookSecret: (connectionId) => `/shipping/connections/${connectionId}/webhook-secret`,
    deleteConnection: (connectionId) => `/shipping/connections/${connectionId}`,
    orderRates: (orderId) => `/shipping/orders/${orderId}/rates`,
    orderRatesByProvider: (orderId) => `/shipping/orders/${orderId}/rates/by-provider`,
    refreshOrderRates: (orderId) => `/shipping/orders/${orderId}/rates/refresh`,
    shipOrder: (orderId) => `/shipping/orders/${orderId}/ship`,
    shipmentLabel: (shipmentId) => `/shipping/shipments/${shipmentId}/label`,
    labels: '/shipping/labels',
    bulkShipments: '/shipping/shipments/bulk',
    connectionHubs: (connectionId) => `/shipping/connections/${connectionId}/hubs`,
    pickupBagLabel: (connectionId) => `/shipping/connections/${connectionId}/pickup-bag-label`,
    rates: '/shipping-rates',
    ratesBulk: '/shipping-rates/bulk',
    ratesByWilaya: '/shipping-rates/by-wilaya',
  },
  payment: {
    providers: '/payment/providers',
    connections: '/payment/connections',
    updateConnection: (connectionId) => `/payment/connections/${connectionId}`,
    validateConnection: (connectionId) => `/payment/connections/${connectionId}/validate`,
    setDefaultConnection: (connectionId) => `/payment/connections/${connectionId}/set-default`,
    deleteConnection: (connectionId) => `/payment/connections/${connectionId}`,
  },
  subscriptions: {
    packages: '/subscriptions/packages',
    checkout: '/subscriptions/checkout',
    payments: '/subscriptions/payments',
    payment: (id) => `/subscriptions/payments/${id}`,
    current: '/subscriptions/current',
  },
  wallet: {
    balance: '/wallet/balance',
    topup: '/wallet/topup',
    transactions: '/wallet/transactions',
  },
  addons: {
    available: '/add-ons',
    active: '/add-ons/active',
    checkout: '/add-ons/checkout',
    cancel: (id) => `/add-ons/${id}/cancel`,
  },
  notifications: {
    root: '/notifications',
    read: (id) => `/notifications/${id}/read`,
    readAll: '/notifications/read-all',
    delete: (id) => `/notifications/${id}`,
    preferences: '/notifications/preferences',
    subscriptions: '/notifications/subscriptions',
  },
};
