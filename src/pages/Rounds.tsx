import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, ArrowLeft } from 'lucide-react';
import { api } from '../store/api';
import type { Round } from '../types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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

function newId() {
  return Math.random().toString(36).slice(2, 10);
}

const emptyForm = {
  name: '',
  roundType: 'priced',
  closeDate: '',
  preMoney: '',
  postMoney: '',
  pricePerShare: '',
  notes: '',
};

const roundTypeLabels: Record<string, string> = {
  priced: 'Priced Round',
  safe: 'SAFE',
  note: 'Convertible Note',
  option_grant: 'Option Grant',
};

function fmt$(val: number | null) {
  if (val == null) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(val);
}

export default function Rounds() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [rounds, setRounds] = useState<Round[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Round | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Round | null>(null);

  useEffect(() => {
    if (workspaceId) load();
  }, [workspaceId]);

  async function load() {
    setLoading(true);
    try {
      const data = await api.rounds.list(workspaceId!);
      setRounds(data);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(r: Round) {
    setEditing(r);
    setForm({
      name: r.name,
      roundType: r.roundType,
      closeDate: r.closeDate ?? '',
      preMoney: r.preMoney != null ? String(r.preMoney) : '',
      postMoney: r.postMoney != null ? String(r.postMoney) : '',
      pricePerShare: r.pricePerShare != null ? String(r.pricePerShare) : '',
      notes: r.notes,
    });
    setDialogOpen(true);
  }

  function buildPayload() {
    return {
      name: form.name,
      roundType: form.roundType,
      closeDate: form.closeDate || null,
      preMoney: form.preMoney !== '' ? parseFloat(form.preMoney) : null,
      postMoney: form.postMoney !== '' ? parseFloat(form.postMoney) : null,
      pricePerShare: form.pricePerShare !== '' ? parseFloat(form.pricePerShare) : null,
      notes: form.notes,
    };
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const updated = await api.rounds.update(workspaceId!, editing.id, buildPayload());
        setRounds((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        toast.success('Round updated');
      } else {
        const created = await api.rounds.create(workspaceId!, { id: newId(), workspaceId, ...buildPayload() });
        setRounds((prev) => [...prev, created]);
        toast.success('Round created');
      }
      setDialogOpen(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.rounds.delete(workspaceId!, deleteTarget.id);
      setRounds((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success('Round deleted');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to={`/workspaces/${workspaceId}`} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Funding Rounds</h1>
            <p className="text-sm text-muted-foreground mt-1">Named rounds with valuation data.</p>
          </div>
          <Button onClick={openNew}>
            <Plus className="h-4 w-4 mr-2" />
            Add Round
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : rounds.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-sm">No rounds yet.</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Close Date</TableHead>
                <TableHead className="text-right">Pre-Money</TableHead>
                <TableHead className="text-right">Post-Money</TableHead>
                <TableHead className="text-right">Price/Share</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rounds.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="text-muted-foreground">{roundTypeLabels[r.roundType] ?? r.roundType}</TableCell>
                  <TableCell className="text-muted-foreground">{r.closeDate ?? '—'}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{fmt$(r.preMoney)}</TableCell>
                  <TableCell className="text-right font-mono text-sm">{fmt$(r.postMoney)}</TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {r.pricePerShare != null ? `$${r.pricePerShare.toFixed(4)}` : '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm max-w-[160px] truncate">{r.notes || '—'}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 justify-end">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(r)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(r)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* New/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Round' : 'Add Round'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Series A"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Round Type</Label>
              <Select value={form.roundType} onValueChange={(v) => setForm((f) => ({ ...f, roundType: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="priced">Priced Round</SelectItem>
                  <SelectItem value="safe">SAFE</SelectItem>
                  <SelectItem value="note">Convertible Note</SelectItem>
                  <SelectItem value="option_grant">Option Grant</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Close Date</Label>
              <Input
                type="date"
                value={form.closeDate}
                onChange={(e) => setForm((f) => ({ ...f, closeDate: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Pre-Money Valuation ($)</Label>
                <Input
                  type="number"
                  value={form.preMoney}
                  onChange={(e) => setForm((f) => ({ ...f, preMoney: e.target.value }))}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Post-Money Valuation ($)</Label>
                <Input
                  type="number"
                  value={form.postMoney}
                  onChange={(e) => setForm((f) => ({ ...f, postMoney: e.target.value }))}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Price Per Share ($)</Label>
              <Input
                type="number"
                step="0.000001"
                value={form.pricePerShare}
                onChange={(e) => setForm((f) => ({ ...f, pricePerShare: e.target.value }))}
                placeholder="0.0000"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Update' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Round?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteTarget?.name}". Holdings linked to this round will have their round cleared.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
