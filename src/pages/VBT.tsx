import { useMemo, useState } from 'react';
import { Activity, Gauge, Save, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { SidebarProvider } from '@/components/ui/sidebar';
import { Header } from '@/components/Header';
import { AppSidebar } from '@/components/AppSidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { PremiumFeatureGate } from '@/components/PremiumFeatureGate';
import { usePremiumAccess } from '@/hooks/usePremiumAccess';
import { useAthletes } from '@/hooks/useAthletes';
import { useVbtSets } from '@/hooks/useVbtSets';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { VBTCamera } from '@/components/vbt/VBTCamera';
import { VBTSensor } from '@/components/vbt/VBTSensor';
import { velocityLossPercent, velocityZone, type VbtRep } from '@/lib/vbt';

export default function VBT() {
  const { hasPremium, loading } = usePremiumAccess();
  const [reps, setReps] = useState<VbtRep[]>([]);
  const { athletes } = useAthletes();
  const [sourceMode, setSourceMode] = useState<'camera' | 'sensor'>('camera');
  const [athleteId, setAthleteId] = useState<string>('none');
  const [exerciseName, setExerciseName] = useState('Back Squat');
  const [loadKg, setLoadKg] = useState<string>('');
  const [sessionDate, setSessionDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [saving, setSaving] = useState(false);
  const { sets, loading: setsLoading, saveSet, deleteSet } = useVbtSets(
    athleteId === 'none' ? null : athleteId,
  );


  const bestMpv = useMemo(() => reps.reduce((m, r) => Math.max(m, r.mpv), 0), [reps]);
  const avgMpv = useMemo(
    () => (reps.length ? reps.reduce((s, r) => s + r.mpv, 0) / reps.length : 0),
    [reps],
  );
  const lastLoss = reps.length ? velocityLossPercent(bestMpv, reps[reps.length - 1].mpv) : 0;

  const handleSave = async () => {
    if (!exerciseName.trim()) {
      toast.error('Isi nama latihan terlebih dahulu');
      return;
    }
    setSaving(true);
    const res = await saveSet({
      athleteId: athleteId === 'none' ? null : athleteId,
      exerciseName: exerciseName.trim(),
      sessionDate,
      loadKg: loadKg ? Number(loadKg) : null,
      reps,
      source: sourceMode,
    });
    setSaving(false);
    if (res) setReps([]);
  };


  if (loading) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <div className="flex-1 flex items-center justify-center">Memuat...</div>
        </div>
      </SidebarProvider>
    );
  }

  const content = (
    <div className="min-w-0 space-y-5 p-3 sm:p-4 md:space-y-6 md:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-lg border bg-card shadow-sm">
            <Gauge className="h-6 w-6 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase text-primary">HiroCross · Performance Lab</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">VBT Studio</h1>
              <Badge variant="outline" className="gap-1.5">
                <span className="size-1.5 rounded-full bg-primary" />
                Siap merekam
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Pantau kualitas setiap repetisi, lalu simpan hasil latihan.
            </p>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm sm:flex">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">Mode pengukuran</span>
          <span className="font-medium">Kamera atau sensor HP</span>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(330px,0.9fr)] xl:gap-5">
        <div className="min-w-0">
          <Tabs value={sourceMode} onValueChange={(v) => setSourceMode(v as 'camera' | 'sensor')}>
            <TabsList className="mb-4 grid h-auto w-full grid-cols-2 p-1">
              <TabsTrigger value="camera" className="min-h-11 gap-2 py-2">
                <Gauge className="h-4 w-4" />
                <span>Kamera & video</span>
              </TabsTrigger>
              <TabsTrigger value="sensor" className="min-h-11 gap-2 py-2">
                <Activity className="h-4 w-4" />
                <span>Sensor HP</span>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="camera">
              <VBTCamera onRepsChange={setReps} />
            </TabsContent>
            <TabsContent value="sensor">
              <VBTSensor onRepsChange={setReps} />
            </TabsContent>
          </Tabs>
        </div>


        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">Analisis set</CardTitle>
              <CardDescription>Hasil tiap repetisi pada set berjalan.</CardDescription>
            </div>
            {reps.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setReps([])}>
                Reset
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md border bg-muted/20 p-2">
                <p className="text-[11px] text-muted-foreground">Rep</p>
                <p className="text-lg font-bold tabular-nums">{reps.length}</p>
              </div>
              <div className="rounded-md border bg-muted/20 p-2">
                <p className="text-[11px] text-muted-foreground">Best MPV</p>
                <p className="text-lg font-bold tabular-nums">{bestMpv.toFixed(2)}</p>
              </div>
              <div className="rounded-md border bg-muted/20 p-2">
                <p className="text-[11px] text-muted-foreground">Vel. Loss</p>
                <p className="text-lg font-bold tabular-nums">{lastLoss.toFixed(0)}%</p>
              </div>
            </div>

            {reps.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Belum ada repetisi. Hasil pengukuran akan tampil di sini.
              </p>
            ) : (
              <div className="max-h-[420px] overflow-y-auto">
                <Table className="min-w-[560px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>MPV</TableHead>
                      <TableHead>Peak</TableHead>
                      <TableHead>ROM</TableHead>
                      <TableHead>Loss</TableHead>
                      <TableHead>Zona</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reps.map((r) => {
                      const zone = velocityZone(r.mpv);
                      return (
                        <TableRow key={r.index}>
                          <TableCell className="font-medium">{r.index}</TableCell>
                          <TableCell>{r.mpv.toFixed(2)}</TableCell>
                          <TableCell>{r.peak.toFixed(2)}</TableCell>
                          <TableCell>{(r.rom * 100).toFixed(0)} cm</TableCell>
                          <TableCell>{velocityLossPercent(bestMpv, r.mpv).toFixed(0)}%</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px]">
                              {zone.label}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            {reps.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Rata-rata MPV set ini: <span className="font-semibold">{avgMpv.toFixed(2)} m/s</span>
              </p>
            )}

            {/* Simpan set */}
            <div className="space-y-3 border-t pt-4">
              <div>
                <p className="text-sm font-semibold">Simpan hasil set</p>
                <p className="text-xs text-muted-foreground">Pilih atlet dan isi beban sebelum menyimpan.</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Atlet</Label>
                <Select value={athleteId} onValueChange={setAthleteId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Tanpa atlet" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa atlet (pribadi)</SelectItem>
                    {athletes.map((a) => (
                      <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nama latihan</Label>
                <Input
                  value={exerciseName}
                  onChange={(e) => setExerciseName(e.target.value)}
                  placeholder="Back Squat"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Beban (kg)</Label>
                  <Input
                    type="number"
                    value={loadKg}
                    onChange={(e) => setLoadKg(e.target.value)}
                    placeholder="100"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tanggal</Label>
                  <Input
                    type="date"
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                  />
                </div>
              </div>
              <Button
                className="min-h-11 w-full gap-2"
                onClick={handleSave}
                disabled={saving || reps.length === 0}
              >
                <Save className="h-4 w-4" />
                {saving ? 'Menyimpan...' : 'Simpan Set ke Database'}
              </Button>
              <p className="text-[11px] text-muted-foreground">Hasil VBT tersimpan ke riwayat latihan atlet.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Riwayat set tersimpan */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat set</CardTitle>
          <CardDescription>
            {athleteId === 'none'
              ? 'Semua set VBT milik Anda.'
              : `Set VBT untuk ${athletes.find((a) => a.id === athleteId)?.name ?? 'atlet terpilih'}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {setsLoading ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Memuat riwayat...</p>
          ) : sets.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Belum ada set VBT tersimpan.
            </p>
          ) : (
            <div className="space-y-2 sm:hidden">
              {sets.map((s) => (
                <div key={s.id} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s.exercise_name}</p>
                      <p className="text-xs text-muted-foreground">{s.session_date}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-mr-2 -mt-2 shrink-0"
                      aria-label={`Hapus set ${s.exercise_name}`}
                      onClick={() => deleteSet(s.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div><p className="text-muted-foreground">Beban</p><p className="font-medium">{s.load_kg ? `${s.load_kg} kg` : '—'}</p></div>
                    <div><p className="text-muted-foreground">Rep</p><p className="font-medium tabular-nums">{s.reps.length}</p></div>
                    <div><p className="text-muted-foreground">Best MPV</p><p className="font-medium tabular-nums">{s.best_mpv?.toFixed(2) ?? '—'} m/s</p></div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Rata-rata {s.avg_mpv?.toFixed(2) ?? '—'} m/s <span aria-hidden="true">·</span> VL {s.velocity_loss?.toFixed(0) ?? '—'}%
                  </p>
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto sm:block">
              <Table className="min-w-[680px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Latihan</TableHead>
                    <TableHead>Beban</TableHead>
                    <TableHead>Rep</TableHead>
                    <TableHead>Best MPV</TableHead>
                    <TableHead>Avg MPV</TableHead>
                    <TableHead>Vel. Loss</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sets.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>{s.session_date}</TableCell>
                      <TableCell className="font-medium">{s.exercise_name}</TableCell>
                      <TableCell>{s.load_kg ? `${s.load_kg} kg` : '—'}</TableCell>
                      <TableCell>{s.reps.length}</TableCell>
                      <TableCell>{s.best_mpv?.toFixed(2) ?? '—'}</TableCell>
                      <TableCell>{s.avg_mpv?.toFixed(2) ?? '—'}</TableCell>
                      <TableCell>{s.velocity_loss?.toFixed(0) ?? '—'}%</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => deleteSet(s.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );


  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col">
          <Header />
          <main className="flex-1">
            {hasPremium ? (
              content
            ) : (
              <PremiumFeatureGate
                featureName="VBT Kamera"
                description="Ukur kecepatan angkat (MPV & peak velocity) memakai kamera HP, lengkap dengan kalibrasi skala dan notifikasi velocity loss."
              >
                {content}
              </PremiumFeatureGate>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
