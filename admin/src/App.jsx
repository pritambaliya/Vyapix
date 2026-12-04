import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import ToastNotifications from './components/ToastNotifications';
import AdminRoutes from './routes/AdminRoutes';

function App() {
  return (
    <ToastProvider>
      <ThemeProvider>
        <AdminAuthProvider>
          <BrowserRouter>
            <AdminRoutes />
            <ToastNotifications />
          </BrowserRouter>
        </AdminAuthProvider>
      </ThemeProvider>
    </ToastProvider>
  );
}

export default App;
