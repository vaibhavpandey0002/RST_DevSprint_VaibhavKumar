import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Edit2, Plus, Power } from 'lucide-react';
import { usersApi } from '../../api/endpoints';
import { useAuth } from '../../store/AuthContext';
import { useServerClock } from '../../hooks/useServerClock';
import { formatUtcInTimezone } from '../../utils/time';
import { getApiErrorMessage } from '../../utils/errors';
import type { UserDto, UserRole } from '../../types';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const createUserSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Min 8 characters')
    .regex(/[A-Z]/, 'Needs uppercase')
    .regex(/[a-z]/, 'Needs lowercase')
    .regex(/[0-9]/, 'Needs digit')
    .regex(/[^a-zA-Z0-9]/, 'Needs special character'),
  role: z.enum(['Administrator', 'Examiner', 'Student']),
});

const editUserSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  role: z.enum(['Administrator', 'Examiner', 'Student']),
  isActive: z.boolean(),
});

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const { displayTimezone } = useServerClock();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [statusTarget, setStatusTarget] = useState<UserDto | null>(null);

  const usersQ = useQuery({
    queryKey: ['users', { search, roleFilter, statusFilter, page }],
    queryFn: () =>
      usersApi.list({
        search: search || undefined,
        role: roleFilter || undefined,
        isActive: statusFilter || undefined,
        page,
        pageSize: 15,
      }),
  });

  const createForm = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { fullName: '', email: '', password: '', role: 'Student' },
  });

  const editForm = useForm<z.infer<typeof editUserSchema>>({
    resolver: zodResolver(editUserSchema),
    defaultValues: { fullName: '', email: '', role: 'Student', isActive: true },
  });

  const createMut = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      toast.success('User created successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setModalOpen(false);
      createForm.reset();
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { fullName: string; email: string; role: UserRole; isActive: boolean } }) =>
      usersApi.update(id, data),
    onSuccess: () => {
      toast.success('User updated successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false);
      setEditingUser(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const toggleStatusMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => usersApi.updateStatus(id, isActive),
    onSuccess: (updated) => {
      toast.success(updated.isActive ? 'User activated' : 'User deactivated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const openCreate = () => {
    setEditingUser(null);
    createForm.reset({ fullName: '', email: '', password: '', role: 'Student' });
    setModalOpen(true);
  };

  const openEdit = (u: UserDto) => {
    setEditingUser(u);
    editForm.reset({ fullName: u.fullName, email: u.email, role: u.role, isActive: u.isActive });
    setModalOpen(true);
  };

  const columns: Column<UserDto>[] = [
    {
      key: 'name',
      header: 'User',
      sortable: true,
      sortValue: (r) => r.fullName,
      render: (r) => (
        <div>
          <p className="font-medium">{r.fullName}</p>
          <p className="text-xs font-mono text-slate-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      sortValue: (r) => r.role,
      render: (r) => (
        <Badge tone={r.role === 'Administrator' ? 'indigo' : r.role === 'Examiner' ? 'sky' : 'neutral'}>
          {r.role}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge tone={r.isActive ? 'emerald' : 'rose'}>{r.isActive ? 'Active' : 'Inactive'}</Badge>,
    },
    {
      key: 'lastLogin',
      header: 'Last Login',
      render: (r) => <span className="text-xs text-slate-500">{formatUtcInTimezone(r.lastLoginAtUtc, displayTimezone)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => openEdit(r)} aria-label={`Edit ${r.fullName}`}>
            <Edit2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={r.id === currentUser?.id}
            onClick={() => setStatusTarget(r)}
            aria-label={r.isActive ? `Deactivate ${r.fullName}` : `Activate ${r.fullName}`}
            title={r.id === currentUser?.id ? 'You cannot deactivate your own account' : undefined}
          >
            <Power className={`w-4 h-4 ${r.isActive ? 'text-rose-500' : 'text-emerald-500'}`} />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create accounts, assign roles, and control platform access.
          </p>
        </div>
        <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
          Add User
        </Button>
      </div>

      <DataTable
        data={usersQ.data?.items ?? []}
        columns={columns}
        keyExtractor={(r) => r.id}
        isLoading={usersQ.isLoading}
        searchPlaceholder="Search by name or email..."
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        page={page}
        pageSize={15}
        totalCount={usersQ.data?.totalCount}
        onPageChange={setPage}
        toolbarExtra={
          <>
            <Select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Roles' },
                { value: 'Administrator', label: 'Administrator' },
                { value: 'Examiner', label: 'Examiner' },
                { value: 'Student', label: 'Student' },
              ]}
            />
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
            />
          </>
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? 'Edit User' : 'Create User'}
      >
        {editingUser ? (
          <form
            onSubmit={editForm.handleSubmit((data) => updateMut.mutate({ id: editingUser.id, data }))}
            className="space-y-4"
          >
            <Input label="Full Name" error={editForm.formState.errors.fullName?.message} {...editForm.register('fullName')} />
            <Input label="Email" type="email" error={editForm.formState.errors.email?.message} {...editForm.register('email')} />
            <Select
              label="Role"
              error={editForm.formState.errors.role?.message}
              options={[
                { value: 'Student', label: 'Student' },
                { value: 'Examiner', label: 'Examiner' },
                { value: 'Administrator', label: 'Administrator' },
              ]}
              {...editForm.register('role')}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                disabled={editingUser.id === currentUser?.id}
                {...editForm.register('isActive')}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Account is active</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateMut.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={createForm.handleSubmit((data) => createMut.mutate(data))} className="space-y-4">
            <Input label="Full Name" error={createForm.formState.errors.fullName?.message} {...createForm.register('fullName')} />
            <Input label="Email" type="email" error={createForm.formState.errors.email?.message} {...createForm.register('email')} />
            <Input
              label="Initial Password"
              type="password"
              helperText="Min 8 chars, uppercase, lowercase, digit & special char"
              error={createForm.formState.errors.password?.message}
              {...createForm.register('password')}
            />
            <Select
              label="Role"
              error={createForm.formState.errors.role?.message}
              options={[
                { value: 'Student', label: 'Student' },
                { value: 'Examiner', label: 'Examiner' },
                { value: 'Administrator', label: 'Administrator' },
              ]}
              {...createForm.register('role')}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={createMut.isPending}>
                Create User
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          if (statusTarget) {
            toggleStatusMut.mutate({ id: statusTarget.id, isActive: !statusTarget.isActive });
          }
        }}
        isLoading={toggleStatusMut.isPending}
        variant={statusTarget?.isActive ? 'danger' : 'primary'}
        title={statusTarget?.isActive ? 'Deactivate User?' : 'Activate User?'}
        message={
          statusTarget?.isActive
            ? `Deactivating ${statusTarget.fullName} will immediately block login and reject any active JWT tokens.`
            : `Restore platform access for ${statusTarget?.fullName}?`
        }
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
