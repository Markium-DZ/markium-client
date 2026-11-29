import PropTypes from 'prop-types';
import { useMemo, useEffect, useReducer, useCallback } from 'react';

import { mutate as swrMutate } from 'swr';

import axios, { endpoints } from 'src/utils/axios';

import { AuthContext } from './auth-context';
import { setSession, isValidToken, jwtDecode } from './utils';
import { useValues } from 'src/api/utils';
import showError from 'src/utils/show_error';
import { success } from 'src/theme/palette';
import { readAcquisition } from 'src/utils/acquisition';
import { identifyUser, resetPostHog, captureEvent } from 'src/utils/posthog';

// ----------------------------------------------------------------------
/**
 * NOTE:
 * We only build demo at basic level.
 * Customer will need to do some extra handling yourself if you want to extend the logic and other features...
 */
// ----------------------------------------------------------------------

const initialState = {
  user: null,
  loading: true,
};

const reducer = (state, action) => {
  if (action.type === 'INITIAL') {
    return {
      loading: false,
      user: action.payload.user,
    };
  }
  if (action.type === 'LOGIN') {
    return {
      ...state,
      user: action.payload.user,
    };
  }
  if (action.type === 'REGISTER') {
    return {
      ...state,
      user: action.payload.user,
    };
  }
  if (action.type === 'UPDATE_USER') {
    return {
      ...state,
      user: action.payload.user,
    };
  }
  if (action.type === 'LOGOUT') {
    return {
      ...state,
      user: null,
    };
  }
  return state;
};

// ----------------------------------------------------------------------

const STORAGE_KEY = 'accessToken';

export const USER_STORAGE_KEY = 'zaity-user-info';

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const initialize = useCallback(async () => {
    try {
      const token = localStorage.getItem(STORAGE_KEY);
      if (token) {
        setSession(token);

        const getUserInfo = localStorage.getItem(USER_STORAGE_KEY);
        if (getUserInfo !== null) {
          const user = JSON.parse(getUserInfo);
          identifyUser(user);
          dispatch({
            type: 'INITIAL',
            payload: {
              user: {
                ...user,
                token,
              },
            },
          });

          // The cached profile can be stale (e.g. store slug changed by an
          // admin) — refresh it from the server in the background.
          axios
            .get(endpoints.auth.me)
            .then((response) => {
              const client = response.data.data;
              localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(client));
              dispatch({ type: 'UPDATE_USER', payload: { user: { ...client, token } } });
            })
            .catch(() => {});
        }
      } else {
        dispatch({
          type: 'INITIAL',
          payload: {
            user: null,
          },
        });
      }
    } catch (error) {
      dispatch({
        type: 'INITIAL',
        payload: {
          user: null,
        },
      });
    }
  }, []);

  useEffect(() => {
    initialize();
  }, [initialize]);

  // LOGIN
  const login = useCallback(async (phone, password, turnstileToken) => {
    const body = {
      phone,
      password,
    };
    if (turnstileToken) {
      body['cf-turnstile-response'] = turnstileToken;
    }
    try {
      const response = await axios.post(endpoints.auth.login, body);
      const { token, client } = response.data.data;
      setSession(token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...client }));
      identifyUser(client);
      captureEvent('client_logged_in', { method: 'phone' });
      // Clear stale SWR cache from previous user session
      swrMutate(() => true, undefined, { revalidate: false });
      dispatch({
        type: 'LOGIN',
        payload: {
          user: {
            ...client,
            token,
          },
        },
      });
      return {success: true, message: 'Login successful!'}
    } catch (error) {
      console.error('Login failed:', error);
      return {success: false, message: 'Login failed!'}
    }
  }, []);

  // REGISTER
  const register = useCallback(async (name, phone, password, turnstileToken) => {
    const body = { name, phone, password };
    if (turnstileToken) {
      body['cf-turnstile-response'] = turnstileToken;
    }
    const acquisition = readAcquisition();
    if (acquisition) {
      body.acquisition = acquisition;
    }

    const response = await axios.post(endpoints.auth.register, body);

    const { token, client } = response.data.data;

    setSession(token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...client }));
    identifyUser(client);
    captureEvent('client_signed_up', { method: 'phone' });
    // Clear stale SWR cache from any previous session
    swrMutate(() => true, undefined, { revalidate: false });

    dispatch({
      type: 'REGISTER',
      payload: {
        user: {
          ...client,
          token,
        },
      },
    });
  }, []);

  // LOGOUT
  const logout = useCallback(async () => {
    setSession(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    resetPostHog();
    // Clear all SWR cache so next user doesn't see stale data
    swrMutate(() => true, undefined, { revalidate: false });
    dispatch({
      type: 'LOGOUT',
    });
  }, []);

  // UPDATE USER
  const updateUser = useCallback((userData) => {
    // Deep merge for nested objects like store
    const updatedUser = {
      ...state.user,
      ...userData,
      // Handle nested objects properly
      ...(userData.store && state.user?.store && {
        store: {
          ...state.user.store,
          ...userData.store,
        }
      })
    };
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updatedUser));
    dispatch({
      type: 'UPDATE_USER',
      payload: {
        user: updatedUser,
      },
    });
  }, [state.user]);

  // REFRESH USER (fetch latest from server)
  const refreshUser = useCallback(async () => {
    try {
      const response = await axios.get(endpoints.auth.me);
      const client = response.data.data;
      const token = localStorage.getItem(STORAGE_KEY);
      const updatedUser = { ...client, token };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(client));
      dispatch({
        type: 'UPDATE_USER',
        payload: { user: updatedUser },
      });
      return updatedUser;
    } catch (error) {
      console.error('Failed to refresh user:', error);
      return null;
    }
  }, []);

  // ----------------------------------------------------------------------

  const checkAuthenticated = state.user ? 'authenticated' : 'unauthenticated';

  const status = state.loading ? 'loading' : checkAuthenticated;

  // const {data} = useValues();

  const memoizedValue = useMemo(
    () => ({
      user: state.user,
      method: 'jwt',
      // system_data:data,
      loading: status === 'loading',
      authenticated: status === 'authenticated',
      unauthenticated: status === 'unauthenticated',
      //
      login,
      register,
      logout,
      updateUser,
      refreshUser,
    }),
    [login, logout, register, updateUser, refreshUser, state.user, status]
  );

  return <AuthContext.Provider value={memoizedValue}>{children}</AuthContext.Provider>;
}

AuthProvider.propTypes = {
  children: PropTypes.node,
};
