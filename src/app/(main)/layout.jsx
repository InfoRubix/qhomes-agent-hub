// Everything in (main) shares sign-in and on-screen messages.
// (The folder name in brackets groups pages without adding to the address.)
import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/components/Toast';

export default function MainLayout({ children }) {
  return (
    <AuthProvider>
      <ToastProvider>{children}</ToastProvider>
    </AuthProvider>
  );
}
