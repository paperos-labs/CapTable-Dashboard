import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Plus, Pencil, Trash2, ExternalLink } from 'lucide-react';
import { api } from '../store/api';
import type { Workspace, ShareClass, Stakeholder, Holding, Round } from '../types';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';

const CHART_COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ec4899', '#14b8a6', '#8b5cf6'];

const STAKEHOLDER_TYPE_LABELS: Record<string, string> = {
  founder: 'Founder',
  investor: 'Investor',
  employee: 'Employee',
  advisor: 'Advisor',
  option_pool: 'Option Pool',
  other: 'Other',
};

const CLASS_TYPE_LABELS: Record<string, string> = {
  common: 'Common',
  preferred: 'Preferred',
  option: 'Option',
  warrant: 'Warrant',
  safe: 'SAFE',
  note: 'Convertible Note',
};

function fmt(n: number) {
  return n.toLocaleString();
}

function pct(n: number, total: number) {
  if (total === 0) return '—';
  return ((n / total) * 100).toFixed(2) + '%';
}

// ── Holding Dialog ────────────────────────────────────────────────────────────

interface HoldingDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Partial<Holding>) => Promise<void>;
  initial?: Holding | null;
  stakeholders: Stakeholder[];
  shareClasses: ShareClass[];
  rounds: Round[];
}

function HoldingDialog({ open, onClose, onSave, initial, stakeholders, shareClasses, rounds }: HoldingDialogProps) {
  const [stakeholderId, setStakeholderId] = useState('');
  const [shareClassId, setShareClassId] = useState('');
  const [roundId, setRoundId] = useState('');
  const [shares, setShares] = useState('');
  const [pricePaid, setPricePaid] = useState('');
  const [grantDate, setGrantDate] = useState('');
  const [vestingMonths, setVestingMonths] = useState('');
  const [cliffMonths, setCliffMonths] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStakeholderId(initial?.stakeholderId ?? '');
      setShareClassId(initial?.shareClassId ?? '');
      setRoundId(initial?.roundId ?? '');
      setShares(initial?.shares?.toString() ?? '');
      setPricePaid(initial?.pricePaid?.toString() ?? '');
      setGrantDate(initial?.grantDate ?? '');
      setVestingMonths(initial?.vestingMonths?.toString() ?? '');
      setCliffMonths(initial?.cliffMonths?.toString() ?? '');
      setNotes(initial?.notes ?? '');
    }
  }, [open, initial]);

  async function handleSave() {
    if (!stakeholderId || !shareClassId || !shares) return;
    setSaving(true);
    try {
      await onSave({
        stakeholderId,
        shareClassId,
        roundId: roundId || null,
        shares: parseInt(shares, 10),
        pricePaid: pricePaid ? parseFloat(pricePaid) : null,
        grantDate: grantDate || null,
        vestingMonths: vestingMonths ? parseInt(vestingMonths, 10) : null,
        cliffMonths: cliffMonths ? parseInt(cliffMonths, 10) : null,
        notes,
      });
      onClose();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit Holding' : 'Add Holding'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label>Stakeholder *</Label>
            <Select value={stakeholderId} onValueChange={setStakeholderId}>
              <SelectTrigger><SelectValue placeholder="Select stakeholder" /></SelectTrigger>
              <SelectContent>
                {stakeholders.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Share Class *</Label>
            <Select value={shareClassId} onValueChange={setShareClassId}>
              <SelectTrigger><SelectValue placeholder="Select share class" /></SelectTrigger>
              <SelectContent>
                {shareClasses.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Round (optional)</Label>
            <Select value={roundId} onValueChange={setRoundId}>
              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">None</SelectItem>
                {rounds.map(r => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Shares *</Label>
              <Input type="number" value={shares} onChange={e => setShares(e.target.value)} placeholder="100000" />
            </div>
            <div className="grid gap-1.5">
              <Label>Price Paid ($)</Label>
              <Input type="number" step="0.0001" value={pricePaid} onChange={e => setPricePaid(e.target.value)} placeholder="1.00" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Grant Date</Label>
              <Input type="date" value={grantDate} onChange={e => setGrantDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Vesting (months)</Label>
              <Input type="number" value={vestingMonths} onChange={e => setVestingMonths(e.target.value)} placeholder="48" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Cliff (months)</Label>
              <Input type="number" value={cliffMonths} onChange={e => setCliffMonths(e.target.value)} placeholder="12" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !stakeholderId || !shareClassId || !shares}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Share Class Dialog ────────────────────────────────────────────────────────

interface ShareClassDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Partial<ShareClass>) => Promise<void>;
  initial?: ShareClass | null;
}

function ShareClassDialog({ open, onClose, onSave, initial }: ShareClassDialogProps) {
  const [name, setName] = useState('');
  const [classType, setClassType] = useState('common');
  const [authorized, setAuthorized] = useState('');
  const [liquidationPref, setLiquidationPref] = useState('1.0');
  const [seniority, setSeniority] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? '');
      setClassType(initial?.classType ?? 'common');
      setAuthorized(initial?.authorized?.toString() ?? '');
      setLiquidationPref(initial?.liquidationPref?.toString() ?? '1.0');
      setSeniority(initial?.seniority?.toString() ?? '0');
      setNotes(initial?.notes ?? '');
    }
  }, [open, initial]);

  async function handleSave() {
    if (!name) return;
    setSaving(true);
    try {
      await onSave({
        name,
        classType,
        authorized: parseInt(authorized || '0', 10),
        liquidationPref: parseFloat(liquidationPref || '1'),
        seniority: parseInt(seniority || '0', 10),
        notes,
      });
      onClose();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit Share Class' : 'Add Share Class'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label>Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Common Stock" />
          </div>
          <div className="grid gap-1.5">
            <Label>Class Type</Label>
            <Select value={classType} onValueChange={setClassType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="common">Common</SelectItem>
                <SelectItem value="preferred">Preferred</SelectItem>
                <SelectItem value="option">Option</SelectItem>
                <SelectItem value="warrant">Warrant</SelectItem>
                <SelectItem value="safe">SAFE</SelectItem>
                <SelectItem value="note">Convertible Note</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Authorized Shares</Label>
              <Input type="number" value={authorized} onChange={e => setAuthorized(e.target.value)} placeholder="10000000" />
            </div>
            <div className="grid gap-1.5">
              <Label>Liquidation Pref</Label>
              <Input type="number" step="0.01" value={liquidationPref} onChange={e => setLiquidationPref(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Seniority (0 = lowest)</Label>
            <Input type="number" value={seniority} onChange={e => setSeniority(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !name}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main CapTable Page ────────────────────────────────────────────────────────

export default function CapTable() {
  const { workspaceId } = useParams<{ workspaceId: string }>();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [shareClasses, setShareClasses] = useState<ShareClass[]>([]);
  const [stakeholders, setStakeholders] = useState<Stakeholder[]>([]);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [loading, setLoading] = useState(true);

  const [holdingDialog, setHoldingDialog] = useState(false);
  const [editHolding, setEditHolding] = useState<Holding | null>(null);
  const [deleteHolding, setDeleteHolding] = useState<Holding | null>(null);

  const [classDialog, setClassDialog] = useState(false);
  const [editClass, setEditClass] = useState<ShareClass | null>(null);
  const [deleteClass, setDeleteClass] = useState<ShareClass | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    Promise.all([
      api.workspaces.list(),
      api.shareClasses.list(workspaceId),
      api.stakeholders.list(workspaceId),
      api.holdings.list(workspaceId),
      api.rounds.list(workspaceId),
    ]).then(([wsList, sc, sh, h, r]) => {
      setWorkspace(wsList.find(w => w.id === workspaceId) ?? null);
      setShareClasses(sc);
      setStakeholders(sh);
      setHoldings(h);
      setRounds(r);
    }).catch(() => toast.error('Failed to load cap table'))
      .finally(() => setLoading(false));
  }, [workspaceId]);

  // ── Computed totals ──────────────────────────────────────────────────────

  const totalIssued = useMemo(() => holdings.reduce((s, h) => s + h.shares, 0), [holdings]);
  const totalAuthorized = workspace?.totalAuthorized ?? 0;

  const ownershipByType = useMemo(() => {
    const map: Record<string, number> = {};
    for (const h of holdings) {
      const s = stakeholders.find(st => st.id === h.stakeholderId);
      const type = s?.stakeholderType ?? 'other';
      map[type] = (map[type] ?? 0) + h.shares;
    }
    return Object.entries(map).map(([name, value]) => ({
      name: STAKEHOLDER_TYPE_LABELS[name] ?? name,
      value,
    }));
  }, [holdings, stakeholders]);

  // shares per stakeholder per class: map[stakeholderId][classId] = shares
  const holdingMap = useMemo(() => {
    const m: Record<string, Record<string, number>> = {};
    for (const h of holdings) {
      if (!m[h.stakeholderId]) m[h.stakeholderId] = {};
      m[h.stakeholderId][h.shareClassId] = (m[h.stakeholderId][h.shareClassId] ?? 0) + h.shares;
    }
    return m;
  }, [holdings]);

  const stakeholderTotals = useMemo(() => {
    const m: Record<string, number> = {};
    for (const h of holdings) {
      m[h.stakeholderId] = (m[h.stakeholderId] ?? 0) + h.shares;
    }
    return m;
  }, [holdings]);

  // Group stakeholders by type
  const grouped = useMemo(() => {
    const order = ['founder', 'investor', 'employee', 'advisor', 'option_pool', 'other'];
    const map: Record<string, Stakeholder[]> = {};
    for (const s of stakeholders) {
      const t = s.stakeholderType;
      if (!map[t]) map[t] = [];
      map[t].push(s);
    }
    return order.filter(t => map[t]?.length).map(t => ({ type: t, items: map[t] }));
  }, [stakeholders]);

  // ── Handlers ─────────────────────────────────────────────────────────────

  async function saveHolding(data: Partial<Holding>) {
    if (!workspaceId) return;
    if (editHolding) {
      const updated = await api.holdings.update(workspaceId, editHolding.id, data);
      setHoldings(prev => prev.map(h => h.id === updated.id ? updated : h));
      toast.success('Holding updated');
    } else {
      const created = await api.holdings.create(workspaceId, { ...data, id: crypto.randomUUID(), workspaceId });
      setHoldings(prev => [...prev, created]);
      toast.success('Holding added');
    }
  }

  async function handleDeleteHolding() {
    if (!workspaceId || !deleteHolding) return;
    await api.holdings.delete(workspaceId, deleteHolding.id);
    setHoldings(prev => prev.filter(h => h.id !== deleteHolding.id));
    setDeleteHolding(null);
    toast.success('Holding removed');
  }

  async function saveClass(data: Partial<ShareClass>) {
    if (!workspaceId) return;
    if (editClass) {
      const updated = await api.shareClasses.update(workspaceId, editClass.id, data);
      setShareClasses(prev => prev.map(c => c.id === updated.id ? updated : c));
      toast.success('Share class updated');
    } else {
      const created = await api.shareClasses.create(workspaceId, { ...data, id: crypto.randomUUID(), workspaceId });
      setShareClasses(prev => [...prev, created]);
      toast.success('Share class added');
    }
  }

  async function handleDeleteClass() {
    if (!workspaceId || !deleteClass) return;
    await api.shareClasses.delete(workspaceId, deleteClass.id);
    setShareClasses(prev => prev.filter(c => c.id !== deleteClass.id));
    setDeleteClass(null);
    toast.success('Share class deleted');
  }

  if (loading) return <p className="text-muted-foreground text-sm">Loading…</p>;
  if (!workspace) return <p className="text-muted-foreground text-sm">Workspace not found.</p>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="text-sm text-muted-foreground mb-1">
            <Link to="/" className="hover:underline">Workspaces</Link>
            {' / '}
            <span>{workspace.name}</span>
          </div>
          <h1 className="text-2xl font-semibold">{workspace.name}</h1>
          <div className="flex gap-3 mt-1 text-sm text-muted-foreground">
            {workspace.paperosWorkspaceId && (
              <span className="flex items-center gap-1">
                PaperOS: {workspace.paperosWorkspaceId}
                <ExternalLink className="h-3 w-3" />
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/workspaces/${workspaceId}/rounds`}>Rounds</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/workspaces/${workspaceId}/stakeholders`}>Stakeholders</Link>
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Authorized</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{fmt(totalAuthorized)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Issued</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{fmt(totalIssued)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Remaining</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{fmt(Math.max(0, totalAuthorized - totalIssued))}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Utilization</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{pct(totalIssued, totalAuthorized)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Chart + Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Ownership donut */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm">Ownership by Type</CardTitle>
          </CardHeader>
          <CardContent>
            {ownershipByType.length === 0 ? (
              <p className="text-sm text-muted-foreground">No holdings yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={ownershipByType}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {ownershipByType.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmt(v) + ' shares'} />
                  <Legend iconSize={10} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Cap table grid */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Cap Table</CardTitle>
            <Button size="sm" onClick={() => { setEditHolding(null); setHoldingDialog(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Holding
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[160px]">Stakeholder</TableHead>
                    {shareClasses.map(c => (
                      <TableHead key={c.id} className="text-right min-w-[110px]">{c.name}</TableHead>
                    ))}
                    <TableHead className="text-right min-w-[110px]">Total Shares</TableHead>
                    <TableHead className="text-right min-w-[90px]">Ownership</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grouped.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={shareClasses.length + 4} className="text-center text-muted-foreground py-8">
                        No stakeholders yet. Add stakeholders first, then record holdings.
                      </TableCell>
                    </TableRow>
                  )}
                  {grouped.map(group => (
                    <>
                      {/* Group header row */}
                      <TableRow key={`group-${group.type}`} className="bg-muted/40">
                        <TableCell
                          colSpan={shareClasses.length + 4}
                          className="py-1.5 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                        >
                          {STAKEHOLDER_TYPE_LABELS[group.type] ?? group.type}
                        </TableCell>
                      </TableRow>
                      {group.items.map(s => {
                        const total = stakeholderTotals[s.id] ?? 0;
                        const rowHoldings = holdings.filter(h => h.stakeholderId === s.id);
                        return (
                          <TableRow key={s.id}>
                            <TableCell className="font-medium">{s.name}</TableCell>
                            {shareClasses.map(c => {
                              const n = holdingMap[s.id]?.[c.id] ?? 0;
                              const h = rowHoldings.find(h => h.shareClassId === c.id);
                              return (
                                <TableCell key={c.id} className="text-right">
                                  {n > 0 ? (
                                    <span
                                      className="cursor-pointer hover:underline"
                                      onClick={() => { setEditHolding(h ?? null); setHoldingDialog(true); }}
                                    >
                                      {fmt(n)}
                                    </span>
                                  ) : '—'}
                                </TableCell>
                              );
                            })}
                            <TableCell className="text-right font-medium">{fmt(total)}</TableCell>
                            <TableCell className="text-right text-muted-foreground">{pct(total, totalIssued)}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => {
                                  const h = rowHoldings[0];
                                  if (h) setDeleteHolding(h);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Share Classes tab */}
      <Tabs defaultValue="share-classes">
        <TabsList>
          <TabsTrigger value="share-classes">Share Classes</TabsTrigger>
        </TabsList>
        <TabsContent value="share-classes">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Share Classes</CardTitle>
              <Button size="sm" onClick={() => { setEditClass(null); setClassDialog(true); }}>
                <Plus className="h-4 w-4 mr-1" /> Add Class
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Authorized</TableHead>
                    <TableHead className="text-right">Issued</TableHead>
                    <TableHead className="text-right">Liq. Pref</TableHead>
                    <TableHead className="text-right">Seniority</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shareClasses.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No share classes yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {shareClasses.map(c => {
                    const issued = holdings
                      .filter(h => h.shareClassId === c.id)
                      .reduce((s, h) => s + h.shares, 0);
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{CLASS_TYPE_LABELS[c.classType] ?? c.classType}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{fmt(c.authorized)}</TableCell>
                        <TableCell className="text-right">{fmt(issued)}</TableCell>
                        <TableCell className="text-right">{c.liquidationPref}x</TableCell>
                        <TableCell className="text-right">{c.seniority}</TableCell>
                        <TableCell>
                          <div className="flex gap-1 justify-end">
                            <Button variant="ghost" size="icon" className="h-7 w-7"
                              onClick={() => { setEditClass(c); setClassDialog(true); }}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7"
                              onClick={() => setDeleteClass(c)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <HoldingDialog
        open={holdingDialog}
        onClose={() => { setHoldingDialog(false); setEditHolding(null); }}
        onSave={saveHolding}
        initial={editHolding}
        stakeholders={stakeholders}
        shareClasses={shareClasses}
        rounds={rounds}
      />

      <ShareClassDialog
        open={classDialog}
        onClose={() => { setClassDialog(false); setEditClass(null); }}
        onSave={saveClass}
        initial={editClass}
      />

      <AlertDialog open={!!deleteHolding} onOpenChange={v => !v && setDeleteHolding(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete holding?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this holding record.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteHolding}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteClass} onOpenChange={v => !v && setDeleteClass(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete share class?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete this share class and all associated holdings.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteClass}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
