"use client";

import React, { useState } from "react";
import {
  UserPlus,
  KeyRound,
  Ban,
  CheckCircle2,
  Trash2,
  X,
  ShieldAlert,
  UserCog,
} from "lucide-react";

type UserRole = "admin" | "staff";
type AccountStatus = "Active" | "Disabled";

interface StaffAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
}

const INITIAL_USERS: StaffAccount[] = [
  {
    id: "usr-1",
    username: "admin",
    displayName: "Administrator",
    role: "admin",
    status: "Active",
  },
  {
    id: "usr-2",
    username: "woopyoly",
    displayName: "YOLY",
    role: "staff",
    status: "Active",
  },
];

export default function UserManagementPage() {
  const [users, setUsers] = useState<StaffAccount[]>(INITIAL_USERS);

  // Add Staff Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("staff");
  const [newPassword, setNewPassword] = useState("");

  // Edit / Reset Modal State
  const [editingUser, setEditingUser] = useState<StaffAccount | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("staff");
  const [resetPassword, setResetPassword] = useState("");

  // Remove Confirmation State
  const [removingUser, setRemovingUser] = useState<StaffAccount | null>(null);

  // Feedback Banner
  const [notice, setNotice] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = newUsername.trim().toLowerCase();
    if (!cleanUsername || !newDisplayName.trim() || !newPassword.trim()) return;

    const alreadyExists = users.some(
      (u) => u.username.toLowerCase() === cleanUsername
    );
    if (alreadyExists) {
      showToast(`Username "${cleanUsername}" is already taken.`);
      return;
    }

    const created: StaffAccount = {
      id: `usr-${Date.now()}`,
      username: cleanUsername,
      displayName: newDisplayName.trim(),
      role: newRole,
      status: "Active",
    };

    setUsers((prev) => [...prev, created]);
    setNewUsername("");
    setNewDisplayName("");
    setNewRole("staff");
    setNewPassword("");
    setShowAddModal(false);
    showToast(`Added staff account "${created.username}".`);
  };

  const openEditResetModal = (user: StaffAccount) => {
    setEditingUser(user);
    setEditDisplayName(user.displayName);
    setEditRole(user.role);
    setResetPassword("");
  };

  const handleSaveEditReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setUsers((prev) =>
      prev.map((u) =>
        u.id === editingUser.id
          ? {
              ...u,
              displayName: editDisplayName.trim() || u.displayName,
              role: editRole,
            }
          : u
      )
    );

    const passwordMsg = resetPassword.trim()
      ? " and password was reset"
      : "";
    showToast(`Updated "${editingUser.username}"${passwordMsg}.`);
    setEditingUser(null);
  };

  const handleToggleStatus = (user: StaffAccount) => {
    const nextStatus: AccountStatus =
      user.status === "Active" ? "Disabled" : "Active";
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
    );
    showToast(
      `Account "${user.username}" is now ${nextStatus.toLowerCase()}.`
    );
  };

  const handleConfirmRemove = () => {
    if (!removingUser) return;
    setUsers((prev) => prev.filter((u) => u.id !== removingUser.id));
    showToast(`Removed account "${removingUser.username}".`);
    setRemovingUser(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & + Add Staff Button */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Access Control &amp; Staff Accounts
            </span>
          </div>

          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            👥 User Management
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Only administrators can add staff, reset passwords, change roles and disable accounts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>+ Add Staff</span>
        </button>
      </div>

      {/* Feedback Notice */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-900">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-blue-700 hover:text-blue-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Users Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <UserCog className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                System Accounts
              </h3>
              <p className="text-xs text-slate-500">
                {users.length} total accounts ·{" "}
                {users.filter((u) => u.status === "Active").length} active
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-4">Username</th>
                <th className="px-4 py-3">Display Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const isActive = user.status === "Active";
                return (
                  <tr key={user.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 pr-4 font-mono text-xs font-bold text-slate-900">
                      {user.username}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">
                      {user.displayName}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          user.role === "admin"
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {isActive ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Ban className="h-3 w-3" />
                        )}
                        {user.status}
                      </span>
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditResetModal(user)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                        >
                          <KeyRound className="h-3 w-3 text-blue-600" />
                          <span>Edit / Reset</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleStatus(user)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                            isActive
                              ? "border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          <Ban className="h-3 w-3" />
                          <span>{isActive ? "Disable" : "Enable"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRemovingUser(user)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Add Staff Account
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddStaff} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="e.g. woopstaff01"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="e.g. Staff Test"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="staff">staff</option>
                    <option value="admin">admin</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Initial Password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Reset Password Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit / Reset — {editingUser.username}
                </h3>
                <p className="text-xs text-slate-500">
                  Update display name, role, or set a new password
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEditReset}
              className="mt-4 space-y-3 text-sm"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Role
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  <option value="staff">staff</option>
                  <option value="admin">admin</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  New Password (leave blank to keep current)
                </label>
                <input
                  type="password"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Enter new password to reset"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Account Confirmation Modal */}
      {removingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center gap-2.5 text-rose-700">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-base font-bold text-slate-900">
                Remove Account?
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Sigurado ka bang gusto mong tanggalin ang account ni{" "}
              <strong className="text-slate-900">{removingUser.displayName}</strong>{" "}
              (<span className="font-mono">{removingUser.username}</span>)?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemovingUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}