import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, ArrowLeft } from 'lucide-react';
import { api } from '../store/api';
import type { Stakeholder, Holding } from '../types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
  email: '',
  stakeholderType: 'individual',
  groupName: '',
  notes: '',
};

const typeColors: Record<string, string> = {
  founder: 'bg-blue-100 text-blue-800',
  investor: 'bg-purple-100 text-purple-800',
  employee: 'bg-green-100 text-green-800',
  advisor: 'bg-yellow-100 text-yellow-800',
  option_pool: 'bg-orange-100 text-orange-800',
  other: 'bg-gray-100 text-gray-800',
};

const typeLabels: Record<string, string> = {
  founder: 'Founder',
  investor: 'Investor',
  employee: 'Employee',
  advisor: 'Advisor',
  option_pool: 'Option Pool',
  other: 'Other',
};

export default function Stakeholders() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [stakeholders, setStakeholders] = useState<Stakeholder[]>([]);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Stakeholder | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Stakeholder | null>(null);

  useEffect(() => {
    if (workspaceId) load();
  }, [workspaceId]);

  async function load() {
    setLoading(true);
    try {
      const [sData, hData] = await Promise.all([
        api.stakeholders.list(workspaceId!),
        api.holdings.list(workspaceId!),
      ]);
      setStakeholders(sData);
      setHoldings(hData);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  function totalShares(stakeholderId: string) {
    return holdings
      .filter((h) => h.stakeholderId === stakeholderId)
      .reduce((sum, h) => sum + h.shares, 0);
  }

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(s: Stakeholder) {
    setEditing(s);
    setForm({
      name: s.name,
      email: s.email,
      stakeholderType: s.stakeholderType,
      groupName: s.groupName,
      notes: s.notes,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const updated = await api.stakeholders.update(workspaceId!, editing.id, form);
        setStakeholders((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        toast.success('Stakeholder updated');
      } else {
        const created = await api.stakeholders.create(workspaceId!, { id: newId(), workspaceId, ...form });
        setStakeholders((prev) => [...prev, created]);
        toast.success('Stakeholder created');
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
      await api.stakeholders.delete(workspaceId!, deleteTarget.id);
      setStakeholders((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success('Stakeholder deleted');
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
            <h1 className="text-2xl font-bold text-foreground">Stakeholders</h1>
            <p className="text-sm text-muted-foreground mt-1">People and entities who hold equity.</p>
          </div>
          <Button onClick={openNew}>
            <Plus className="h-4 w-4 mr-2" />
            Add Stakeholder
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : stakeholders.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-sm">No stakeholders yet.</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Group</TableHead>
                <TableHead className="text-right">Total Shares</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stakeholders.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{s.email || '—'}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${typeColors[s.stakeholderType] ?? typeColors.other}`}>
                      {typeLabels[s.stakeholderType] ?? s.stakeholderType}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{s.groupName || '—'}</TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {totalShares(s.id).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm max-w-[160px] truncate">{s.notes || '—'}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 justify-end">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(s)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(s)}>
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
            <DialogTitle>{editing ? 'Edit Stakeholder' : 'Add Stakeholder'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Jane Smith"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="jane@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Stakeholder Type</Label>
              <Select value={form.stakeholderType} onValueChange={(v) => setForm((f) => ({ ...f, stakeholderType: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="founder">Founder</SelectItem>
                  <SelectItem value="investor">Investor</SelectItem>
                  <SelectItem value="employee">Employee</SelectItem>
                  <SelectItem value="advisor">Advisor</SelectItem>
                  <SelectItem value="option_pool">Option Pool</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Group Name</Label>
              <Input
                value={form.groupName}
                onChange={(e) => setForm((f) => ({ ...f, groupName: e.target.value }))}
                placeholder="e.g. Accel Partners"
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
            <AlertDialogTitle>Delete Stakeholder?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteTarget?.name}" and all their holdings. This cannot be undone.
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
