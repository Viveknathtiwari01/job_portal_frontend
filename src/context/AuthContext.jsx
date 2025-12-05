import { createContext, useContext, useState, useEffect } from 'react';
import api from '../utils/api';
import { clearAuthData, setAuthData, getAuthData, validatePassword } from '../utils/authUtils';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeAuth = () => {
      try {
        const authData = getAuthData();
        if (authData) {
          setUser(authData.user);
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        clearAuthData();
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (email, password, role) => {
    try {
      const response = await api.post('/auth/login', { email, password, role });
      const { token, user } = response.data.data;
      
      setAuthData(token, user);
      setUser(user);
      
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Login failed'
      };
    }
  };

  const logout = () => {
    clearAuthData();
    setUser(null);
    window.history.pushState(null, '', '/login');
  };

  const autoLoginAfterRegistration = async (email, password, role) => {
    try {
      const result = await login(email, password, role);
      return result;
    } catch (error) {
      console.error('Auto login after registration failed:', error);
      return { success: false, message: 'Registration successful, but auto-login failed. Please login manually.' };
    }
  };

  const register = async (formData) => {
    try {
      const response = await api.post('/auth/register', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return { success: true, data: response.data };
    } catch (error) {
      let errorMessage = 'Registration failed';
      
      if (error.response?.status === 400) {
        if (error.response?.data?.errors) {
          errorMessage = error.response.data.errors.map(err => err.msg).join(', ');
        } else if (error.response?.data?.message) {
          errorMessage = error.response.data.message;
        }
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      return {
        success: false,
        message: errorMessage
      };
    }
  };

  const verifyOTP = async (email, otp) => {
    try {
      const response = await api.post('/auth/verify-otp', { email, otp });
      return { success: true, tempToken: response.data.data.tempToken };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'OTP verification failed'
      };
    }
  };

  const setPassword = async (password, confirmPassword, tempToken) => {
    try {
      await api.post('/auth/set-password', { password, confirmPassword }, {
        headers: {
          Authorization: `Bearer ${tempToken}`
        }
      });
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to set password'
      };
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      logout,
      register,
      verifyOTP,
      setPassword,
      autoLoginAfterRegistration,
      validatePassword
    }}>
      {children}
    </AuthContext.Provider>
  );
};

