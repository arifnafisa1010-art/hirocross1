import { useAuth } from '@/hooks/useAuth';
import { useAdmin } from '@/hooks/useAdmin';
import { useNavigate } from 'react-router-dom';
import logo from '@/assets/hirocross-logo-new.png';
import { toast } from 'sonner';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { LogOut, ShieldCheck } from 'lucide-react';

export function Header() {
  const { signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();

  const handleLogout = async () => {
    const { error } = await signOut();
    if (error) {
      toast.error('Gagal logout');
    }
    navigate('/auth', { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 flex min-w-0 items-center justify-between gap-2 bg-primary px-2 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)] text-primary-foreground sm:px-4 sm:py-3">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
        <SidebarTrigger className="h-11 w-11 shrink-0 p-0 text-primary-foreground hover:bg-primary-foreground/10" />
        <img src={logo} alt="HiroCross Logo" className="h-8 w-8 shrink-0 rounded-lg object-contain" />
        <h1 className="truncate text-base font-extrabold uppercase sm:text-lg">
          Hiro Cross
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {isAdmin && (
          <>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => navigate('/admin')}
              className="h-11 w-11 md:hidden"
              aria-label="Admin"
              title="Admin"
            >
              <ShieldCheck />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/admin')}
              className="hidden text-xs font-bold md:inline-flex"
            >
              <ShieldCheck className="mr-1 h-4 w-4" />
              Admin
            </Button>
          </>
        )}
        <Button
          onClick={handleLogout}
          variant="destructive"
          size="icon"
          className="h-11 w-11 sm:hidden"
          aria-label="Keluar"
          title="Keluar"
        >
          <LogOut />
        </Button>
        <Button
          onClick={handleLogout}
          variant="destructive"
          size="sm"
          className="hidden font-bold sm:inline-flex"
        >
          <LogOut className="mr-1 h-4 w-4" />
          Keluar
        </Button>
      </div>
    </header>
  );
}
