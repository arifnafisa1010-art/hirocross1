import { Save, FolderOpen, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

interface FloatingDockProps {
  onSave?: () => void;
  onLoad?: () => void;
}

export function FloatingDock({ onSave, onLoad }: FloatingDockProps) {
  const handleSave = () => {
    if (onSave) {
      onSave();
    } else {
      toast.success('Data tersimpan ke Cloud!');
    }
  };

  const handleLoad = () => {
    if (onLoad) {
      onLoad();
    } else {
      toast.info('Data dimuat dari Cloud');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-1/2 z-50 flex -translate-x-1/2 flex-row gap-2 rounded-xl border bg-background/95 p-2 shadow-lg backdrop-blur print:hidden sm:bottom-5 sm:left-auto sm:right-5 sm:translate-x-0 sm:flex-col sm:gap-3 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
      <Button
        onClick={handleSave}
        variant="default"
        size="icon"
        className="h-11 w-11 shadow-dock sm:h-12 sm:w-12 sm:rounded-xl"
        title="Simpan ke Cloud"
        aria-label="Simpan ke Cloud"
      >
        <Save className="w-5 h-5" />
      </Button>
      <Button
        onClick={handleLoad}
        variant="default"
        size="icon"
        className="h-11 w-11 shadow-dock sm:h-12 sm:w-12 sm:rounded-xl"
        title="Muat dari Cloud"
        aria-label="Muat dari Cloud"
      >
        <FolderOpen className="w-5 h-5" />
      </Button>
      <Button
        onClick={handlePrint}
        variant="default"
        size="icon"
        className="h-11 w-11 shadow-dock sm:h-12 sm:w-12 sm:rounded-xl"
        title="Print / PDF"
        aria-label="Print / PDF"
      >
        <Printer className="w-5 h-5" />
      </Button>
    </div>
  );
}
