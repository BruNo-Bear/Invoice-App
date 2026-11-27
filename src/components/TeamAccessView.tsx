import React, { useState } from 'react';
import { ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import {
  addCompanyMember,
  removeCompanyMember,
  updateCompanyMember,
} from '../services/firestoreService';
import type { CompanyMember, CompanyProfile, MemberRole } from '../types/billing';

interface TeamAccessViewProps {
  uid: string;
  userEmail: string;
  company: CompanyProfile;
  members: CompanyMember[];
}

export const TeamAccessView: React.FC<TeamAccessViewProps> = ({
  uid,
  userEmail,
  company,
  members,
}) => {
  const isOwner = company.ownerId === uid;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('controller');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await addCompanyMember(uid, company, { name, email, role });
      setSuccessMsg(
        `Added ${email.trim().toLowerCase()} as an authorized invoice controller.`
      );
      setName('');
      setEmail('');
      setRole('controller');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add user.');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (member: CompanyMember, nextRole: MemberRole) => {
    setBusyId(member.id);
    setError(null);
    try {
      await updateCompanyMember(company.id, member.id, {
        name: member.name,
        role: nextRole,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (member: CompanyMember) => {
    setBusyId(member.id);
    setError(null);
    try {
      await removeCompanyMember(uid, company, member.id, member.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove user.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Add User Form (Owner Only) */}
      {isOwner ? (
        <form
          onSubmit={handleAddMember}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Add Users to Control Invoices
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Enter a team member&apos;s email address. Once added, they can sign up or sign in with that verified email (or Google) to create, edit, send, mark paid, and export PDFs for {company.name}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Thabo Mokoena"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Account Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="thabo@company.co.za"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as MemberRole)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                <option value="controller">Invoice Controller</option>
                <option value="manager">Billing Manager</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                {saving ? 'Adding...' : 'Add User'}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-700" role="alert">
              {error}
            </p>
          )}
          {successMsg && (
            <p className="text-xs text-emerald-700 font-medium">{successMsg}</p>
          )}
        </form>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Authorized Invoice Controller Access
            </h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              You are signed in as <span className="font-mono text-slate-900">{userEmail}</span> with permission to create, edit, and control invoices, quotations, and clients for {company.name}. Only the company owner ({company.ownerEmail}) can add or remove users.
            </p>
          </div>
        </div>
      )}

      {/* Authorized Users Directory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Authorized Users ({(company.authorizedEmails || [company.ownerEmail]).length}/25)
            </h3>
            <p className="text-xs text-slate-500">
              Verified accounts permitted to access and control invoices for {company.name}
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200/70">
          {/* Owner Row */}
          <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50">
            <div>
              <p className="text-sm font-medium text-slate-900">Company Owner</p>
              <p className="text-xs font-mono text-slate-500">{company.ownerEmail}</p>
            </div>
            <span className="text-xs font-medium text-slate-700">
              Owner · Full Company &amp; Invoice Control
            </span>
          </div>

          {isOwner && members.length === 0 ? (
            <div className="p-8 text-center">
              <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Users className="w-4 h-4" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-900">
                No additional invoice controllers added yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add a colleague&apos;s Google email above so they can manage invoices and quotations alongside you.
              </p>
            </div>
          ) : isOwner ? (
            members.map((member) => (
              <div
                key={member.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{member.name}</p>
                  <p className="text-xs font-mono text-slate-500">{member.email}</p>
                </div>

                <div className="flex items-center gap-3">
                  <select
                    disabled={busyId === member.id}
                    value={member.role}
                    onChange={(e) =>
                      handleRoleChange(member, e.target.value as MemberRole)
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
                  >
                    <option value="controller">Invoice Controller</option>
                    <option value="manager">Billing Manager</option>
                  </select>

                  <button
                    type="button"
                    disabled={busyId === member.id}
                    onClick={() => handleRemove(member)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ))
          ) : (
            (company.authorizedEmails || [])
              .filter((e) => e !== company.ownerEmail)
              .map((emailAddr) => (
                <div
                  key={emailAddr}
                  className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900 font-mono">
                      {emailAddr}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-600">
                    Invoice Controller
                  </span>
                </div>
              ))
          )}
        </div>
      </div>
    </div>
  );
};
