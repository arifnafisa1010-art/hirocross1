import { useEffect, useMemo, useState } from 'react';
import { addDays, format, startOfWeek, subDays } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, LayoutDashboard, Pencil, Users } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Athlete } from '@/hooks/useAthletes';
import { SidebarProvider } from '@/components/ui/sidebar';
import { Header } from '@/components/Header';
import { AppSidebar } from '@/components/AppSidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useAthletes } from '@/hooks/useAthletes';
import { usePremiumAccess } from '@/hooks/usePremiumAccess';
import { PremiumFeatureGate } from '@/components/PremiumFeatureGate';
import { MuscleBodyMap } from '@/components/MuscleBodyMap';
import { useMuscleHistory } from '@/hooks/useMuscleHistory';
import { MUSCLE_LABELS, type MuscleId } from '@/lib/muscleExercises';
import { calculateSessionLoad } from '@/hooks/useTrainingLoads';
import { cn } from '@/lib/utils';

interface LoadRow {
  id: string;
  athlete_id: string | null;
  session_date: string;
  duration_minutes: number;
  rpe: number;
  session_load: number | null;
  training_type: string;
  notes: string | null;
}

interface VbtRow {
  id: string;
  athlete_id: string | null;
  session_date: string;
  exercise_name: string;
  load_kg: number | null;
  best_mpv: number | null;
  avg_mpv: number | null;
  velocity_loss: number | null;
  source: string;
  reps: unknown;
  notes: string | null;
}

function acwrTone(acwr: number) {
  if (!acwr) return 'text-muted-foreground';
  if (acwr < 0.8) return 'text-blue-400';
  if (acwr <= 1.3) return 'text-emerald-400';
  if (acwr <= 1.5) return 'text-amber-400';
  return 'text-red-400';
}

export default function CoachDashboard() {
  const { user } = useAuth();
  const { hasPremium, loading: premiumLoading } = usePremiumAccess();
  const { athletes, loading: athletesLoading, updateAthlete } = useAthletes();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [loads, setLoads] = useState<LoadRow[]>([]);
  const [vbt, setVbt] = useState<VbtRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Athlete | null>(null);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '', sport: '', position: '', weight: '', height: '', resting_hr: '', notes: '',
  });
  const [sessionDetail, setSessionDetail] = useState<LoadRow | null>(null);
  const [vbtDetail, setVbtDetail] = useState<VbtRow | null>(null);

  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart]);
  const from = format(subDays(weekStart, 21), 'yyyy-MM-dd');
  const wStart = format(weekStart, 'yyyy-MM-dd');
  const wEnd = format(weekEnd, 'yyyy-MM-dd');

  useEffect(() => {
    if (!user) return;
    let cancel = false;
    (async () => {
      const [{ data: l }, { data: v }] = await Promise.all([
        supabase
          .from('training_loads')
          .select('id, athlete_id, session_date, duration_minutes, rpe, session_load, training_type, notes')
          .eq('user_id', user.id)
          .gte('session_date', from)
          .lte('session_date', wEnd),
        supabase
          .from('vbt_sets')
          .select('id, athlete_id, session_date, exercise_name, load_kg, best_mpv, avg_mpv, velocity_loss, source, reps, notes')
          .eq('user_id', user.id)
          .gte('session_date', wStart)
          .lte('session_date', wEnd),
      ]);
      if (cancel) return;
      setLoads((l ?? []) as LoadRow[]);
      setVbt((v ?? []) as VbtRow[]);
    })();
    return () => {
      cancel = true;
    };
  }, [user?.id, from, wStart, wEnd]);

  const stats = useMemo(() => {
    return athletes.map((a) => {
      const mine = loads.filter((l) => l.athlete_id === a.id);
      const loadOf = (r: LoadRow) =>
        r.session_load || calculateSessionLoad(r.duration_minutes, r.rpe);
      const week = mine.filter((r) => r.session_date >= wStart && r.session_date <= wEnd);
      const tss = week.reduce((s, r) => s + loadOf(r), 0);
      const acute = tss;
      const chronic =
        mine.filter((r) => r.session_date >= from && r.session_date <= wEnd)
          .reduce((s, r) => s + loadOf(r), 0) / 4;
      const acwr = chronic > 0 ? acute / chronic : 0;
      const vbtSets = vbt.filter((s) => s.athlete_id === a.id);
      const bestMpv = vbtSets.reduce((m, s) => Math.max(m, s.best_mpv ?? 0), 0);
      return {
        athlete: a,
        sessions: week.length,
        tss,
        acwr,
        vbtCount: vbtSets.length,
        bestMpv,
      };
    });
  }, [athletes, loads, vbt, wStart, wEnd, from]);

  const totalTss = stats.reduce((s, r) => s + r.tss, 0);
  const totalSessions = stats.reduce((s, r) => s + r.sessions, 0);
  const totalVbt = stats.reduce((s, r) => s + r.vbtCount, 0);

  const activeAthlete = selected ?? athletes[0]?.id ?? null;
  const { aggregate } = useMuscleHistory(activeAthlete);

  const intensities = useMemo(() => {
    const weights = aggregate(wStart, wEnd);
    const map: Partial<Record<MuscleId, 0 | 1 | 2 | 3>> = {};
    const values = Object.values(weights);
    const max = values.length ? Math.max(...values) : 0;
    if (!max) return map;
    (Object.entries(weights) as [MuscleId, number][]).forEach(([m, v]) => {
      const ratio = v / max;
      map[m] = ratio >= 0.66 ? 3 : ratio >= 0.33 ? 2 : 1;
    });
    return map;
  }, [aggregate, wStart, wEnd]);

  const topMuscles = useMemo(
    () =>
      (Object.entries(intensities) as [MuscleId, number][])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [intensities],
  );

  const athleteVbt = vbt.filter((s) => s.athlete_id === activeAthlete);
  const athleteSessions = loads
    .filter((l) => l.athlete_id === activeAthlete && l.session_date >= wStart && l.session_date <= wEnd)
    .sort((a, b) => (a.session_date < b.session_date ? -1 : 1));

  const chartData = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = format(addDays(weekStart, i), 'yyyy-MM-dd');
        const tss = loads
          .filter((l) => l.athlete_id === activeAthlete && l.session_date === d)
          .reduce((s, r) => s + (r.session_load || calculateSessionLoad(r.duration_minutes, r.rpe)), 0);
        const sets = vbt.filter((v) => v.athlete_id === activeAthlete && v.session_date === d).length;
        return { day: format(addDays(weekStart, i), 'EEE', { locale: idLocale }), tss, sets };
      }),
    [loads, vbt, activeAthlete, weekStart],
  );

  const openEdit = (a: Athlete) => {
    setEditForm({
      name: a.name ?? '',
      sport: a.sport ?? '',
      position: a.position ?? '',
      weight: a.weight?.toString() ?? '',
      height: a.height?.toString() ?? '',
      resting_hr: a.resting_hr?.toString() ?? '',
      notes: a.notes ?? '',
    });
    setEditing(a);
  };

  const saveEdit = async () => {
    if (!editing || !editForm.name.trim()) return;
    setSaving(true);
    const num = (v: string) => (v.trim() === '' ? null : Number(v));
    const ok = await updateAthlete(editing.id, {
      name: editForm.name.trim(),
      sport: editForm.sport || null,
      position: editForm.position || null,
      weight: num(editForm.weight),
      height: num(editForm.height),
      resting_hr: num(editForm.resting_hr),
      notes: editForm.notes || null,
    });
    setSaving(false);
    if (ok) setEditing(null);
  };

  const vbtReps = (r: unknown) =>
    (Array.isArray(r) ? r : []) as { mpv?: number; peak?: number; peakVelocity?: number; rom?: number }[];

  if (premiumLoading || athletesLoading) {
    return (
      <SidebarProvider>
        <div className="min-h-svh min-w-0 flex w-full overflow-x-clip">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 items-center justify-center">Memuat...</div>
        </div>
      </SidebarProvider>
    );
  }

  const content = (
    <div className="min-w-0 space-y-5 p-3 sm:p-4 md:space-y-6 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <LayoutDashboard className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Dashboard Pelatih</h1>
            <p className="text-sm text-muted-foreground">
              Semua atlet, sesi, VBT, TSS, ACWR, dan Peta Otot dalam satu layar.
            </p>
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
          <Button variant="outline" size="icon" onClick={() => setWeekStart(subDays(weekStart, 7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1 text-center text-xs font-medium sm:min-w-[190px] sm:flex-none sm:text-sm">
            {format(weekStart, 'd MMM', { locale: idLocale })} –{' '}
            {format(weekEnd, 'd MMM yyyy', { locale: idLocale })}
          </div>
          <Button variant="outline" size="icon" onClick={() => setWeekStart(addDays(weekStart, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
          >
            Minggu ini
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Summary label="Atlet" value={String(athletes.length)} />
        <Summary label="Sesi minggu ini" value={String(totalSessions)} />
        <Summary label="Total TSS" value={String(totalTss)} />
        <Summary label="Set VBT" value={String(totalVbt)} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" /> Ringkasan Atlet
            </CardTitle>
            <CardDescription>Klik nama atlet untuk melihat detail dan peta ototnya.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Belum ada atlet terdaftar.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table className="min-w-[620px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Atlet</TableHead>
                      <TableHead>Sesi</TableHead>
                      <TableHead>TSS</TableHead>
                      <TableHead>ACWR</TableHead>
                      <TableHead>Set VBT</TableHead>
                      <TableHead>Best MPV</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.map((s) => (
                      <TableRow
                        key={s.athlete.id}
                        onClick={() => setSelected(s.athlete.id)}
                        className={cn(
                          'cursor-pointer',
                          activeAthlete === s.athlete.id && 'bg-muted/50',
                        )}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {s.athlete.name}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              aria-label="Perbarui atlet"
                              onClick={(e) => { e.stopPropagation(); openEdit(s.athlete); }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>{s.sessions}</TableCell>
                        <TableCell>{s.tss}</TableCell>
                        <TableCell className={cn('font-semibold', acwrTone(s.acwr))}>
                          {s.acwr ? s.acwr.toFixed(2) : '—'}
                        </TableCell>
                        <TableCell>{s.vbtCount}</TableCell>
                        <TableCell>{s.bestMpv ? `${s.bestMpv.toFixed(2)} m/s` : '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Peta Otot Mingguan</CardTitle>
            <CardDescription>
              {athletes.find((a) => a.id === activeAthlete)?.name ?? 'Pilih atlet'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <MuscleBodyMap intensities={intensities} />
            {topMuscles.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center">
                Belum ada latihan tercatat pada minggu ini.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {topMuscles.map(([m, v]) => (
                  <Badge key={m} variant="secondary" className="text-[11px]">
                    {MUSCLE_LABELS[m]} · {v === 3 ? 'Dominan' : v === 2 ? 'Sekunder' : 'Pendukung'}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Grafik Mingguan</CardTitle>
            <CardDescription>TSS harian (batang) dan jumlah set VBT (garis) — mengikuti minggu & atlet terpilih.</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis yAxisId="l" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis yAxisId="r" orientation="right" allowDecimals={false} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }} />
                <Bar yAxisId="l" dataKey="tss" name="TSS" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Line yAxisId="r" dataKey="sets" name="Set VBT" stroke="hsl(var(--accent-foreground))" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Sesi Minggu Ini</CardTitle>
            <CardDescription>Klik sesi untuk melihat detail.</CardDescription>
          </CardHeader>
          <CardContent>
            {athleteSessions.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada sesi pada minggu ini.</p>
            ) : (
              <Table className="min-w-[560px]">
                <TableHeader>
                  <TableRow><TableHead>Tanggal</TableHead><TableHead>Jenis</TableHead><TableHead>Durasi</TableHead><TableHead>RPE</TableHead><TableHead>TSS</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {athleteSessions.map((s) => (
                    <TableRow key={s.id} className="cursor-pointer" onClick={() => setSessionDetail(s)}>
                      <TableCell>{s.session_date}</TableCell>
                      <TableCell className="font-medium">{s.training_type}</TableCell>
                      <TableCell>{s.duration_minutes} mnt</TableCell>
                      <TableCell>{s.rpe}</TableCell>
                      <TableCell>{s.session_load || calculateSessionLoad(s.duration_minutes, s.rpe)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-base">Set VBT Minggu Ini</CardTitle>
          <CardDescription>
            {athletes.find((a) => a.id === activeAthlete)?.name ?? 'Atlet terpilih'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {athleteVbt.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Tidak ada set VBT pada minggu ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[650px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Latihan</TableHead>
                    <TableHead>Beban</TableHead>
                    <TableHead>Best MPV</TableHead>
                    <TableHead>Vel. Loss</TableHead>
                    <TableHead>Sumber</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {athleteVbt.map((s, i) => (
                    <TableRow key={s.id ?? i} className="cursor-pointer" onClick={() => setVbtDetail(s)}>
                      <TableCell>{s.session_date}</TableCell>
                      <TableCell className="font-medium">{s.exercise_name}</TableCell>
                      <TableCell>{s.load_kg ? `${s.load_kg} kg` : '—'}</TableCell>
                      <TableCell>{s.best_mpv?.toFixed(2) ?? '—'}</TableCell>
                      <TableCell>{s.velocity_loss?.toFixed(0) ?? '—'}%</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">{s.source}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Perbarui Atlet</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {([
              ['name', 'Nama', 'text'], ['sport', 'Cabang olahraga', 'text'],
              ['position', 'Posisi', 'text'], ['weight', 'Berat (kg)', 'number'],
              ['height', 'Tinggi (cm)', 'number'], ['resting_hr', 'HR istirahat', 'number'],
            ] as const).map(([k, l, t]) => (
              <div key={k} className="space-y-1">
                <Label className="text-xs">{l}</Label>
                <Input type={t} value={editForm[k]} onChange={(e) => setEditForm({ ...editForm, [k]: e.target.value })} />
              </div>
            ))}
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Catatan</Label>
              <Textarea value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Batal</Button>
            <Button onClick={saveEdit} disabled={saving || !editForm.name.trim()}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!sessionDetail} onOpenChange={(o) => !o && setSessionDetail(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Detail Sesi</DialogTitle></DialogHeader>
          {sessionDetail && (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Detail label="Tanggal" value={sessionDetail.session_date} />
              <Detail label="Jenis" value={sessionDetail.training_type} />
              <Detail label="Durasi" value={`${sessionDetail.duration_minutes} menit`} />
              <Detail label="RPE" value={String(sessionDetail.rpe)} />
              <Detail label="TSS / Load" value={String(sessionDetail.session_load || calculateSessionLoad(sessionDetail.duration_minutes, sessionDetail.rpe))} />
              <div className="col-span-2"><Detail label="Catatan" value={sessionDetail.notes || '—'} /></div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!vbtDetail} onOpenChange={(o) => !o && setVbtDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Detail Set VBT</DialogTitle></DialogHeader>
          {vbtDetail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <Detail label="Latihan" value={vbtDetail.exercise_name} />
                <Detail label="Beban" value={vbtDetail.load_kg ? `${vbtDetail.load_kg} kg` : '—'} />
                <Detail label="Tanggal" value={vbtDetail.session_date} />
                <Detail label="Best MPV" value={vbtDetail.best_mpv ? `${vbtDetail.best_mpv.toFixed(2)} m/s` : '—'} />
                <Detail label="Avg MPV" value={vbtDetail.avg_mpv ? `${vbtDetail.avg_mpv.toFixed(2)} m/s` : '—'} />
                <Detail label="Vel. Loss" value={vbtDetail.velocity_loss != null ? `${vbtDetail.velocity_loss.toFixed(0)}%` : '—'} />
              </div>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Rep</TableHead><TableHead>MPV</TableHead><TableHead>Peak</TableHead><TableHead>ROM</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {vbtReps(vbtDetail.reps).map((r, i) => (
                    <TableRow key={i}>
                      <TableCell>{i + 1}</TableCell>
                      <TableCell>{r.mpv?.toFixed(2) ?? '—'}</TableCell>
                      <TableCell>{(r.peakVelocity ?? r.peak)?.toFixed(2) ?? '—'}</TableCell>
                      <TableCell>{r.rom != null ? `${(r.rom * 100).toFixed(0)} cm` : '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {vbtDetail.notes && <Detail label="Catatan" value={vbtDetail.notes} />}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  return (
    <SidebarProvider>
      <div className="min-h-svh min-w-0 flex w-full overflow-x-clip bg-background">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="min-w-0 flex-1">
            {hasPremium ? (
              content
            ) : (
              <PremiumFeatureGate
                featureName="Dashboard Pelatih"
                description="Pantau semua atlet, sesi, VBT, TSS, ACWR, dan Peta Otot dalam satu layar dengan filter mingguan."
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

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border bg-muted/30 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-words text-2xl font-bold">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium break-words">{value}</p>
    </div>
  );
}
