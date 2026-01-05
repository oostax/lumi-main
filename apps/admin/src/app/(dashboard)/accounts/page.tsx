"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IconPlus, IconServer, IconCloud, IconTrash, IconLoader } from "@tabler/icons-react";
import { toast } from "sonner";

interface VercelAccount {
  id: string;
  email: string;
  teamId?: string;
  projectsCount: number;
  maxProjects: number;
  isActive: boolean;
}

interface SupabaseAccount {
  id: string;
  email: string;
  organizationId: string;
  projectsCount: number;
  maxProjects: number;
  isActive: boolean;
}

export default function AccountsPage() {
  const [vercelAccounts, setVercelAccounts] = useState<VercelAccount[]>([]);
  const [supabaseAccounts, setSupabaseAccounts] = useState<SupabaseAccount[]>([]);

  const [loadingVercel, setLoadingVercel] = useState(true);
  const [loadingSupabase, setLoadingSupabase] = useState(true);

  const [showVercelDialog, setShowVercelDialog] = useState(false);
  const [showSupabaseDialog, setShowSupabaseDialog] = useState(false);

  const [vercelForm, setVercelForm] = useState({ token: "", teamId: "", maxProjects: "3" });
  const [supabaseForm, setSupabaseForm] = useState({ token: "", organizationId: "", maxProjects: "3" });

  const [submittingVercel, setSubmittingVercel] = useState(false);
  const [submittingSupabase, setSubmittingSupabase] = useState(false);

  // Load accounts on mount
  useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    try {
      setLoadingVercel(true);
      const vercelRes = await fetch("/api/accounts/vercel");
      if (vercelRes.ok) {
        const data = await vercelRes.json();
        setVercelAccounts(data);
      }
    } catch (error) {
      console.error("Failed to load Vercel accounts:", error);
    } finally {
      setLoadingVercel(false);
    }

    try {
      setLoadingSupabase(true);
      const supabaseRes = await fetch("/api/accounts/supabase");
      if (supabaseRes.ok) {
        const data = await supabaseRes.json();
        setSupabaseAccounts(data);
      }
    } catch (error) {
      console.error("Failed to load Supabase accounts:", error);
    } finally {
      setLoadingSupabase(false);
    }
  }

  const handleVercelSave = async () => {
    if (!vercelForm.token) {
      toast.error("Vercel token is required");
      return;
    }

    setSubmittingVercel(true);
    try {
      const res = await fetch("/api/accounts/vercel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: vercelForm.token,
          teamId: vercelForm.teamId || undefined,
          maxProjects: parseInt(vercelForm.maxProjects) || 3,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        toast.error(error.error || "Failed to save Vercel account");
        return;
      }

      toast.success("Vercel account added");
      setVercelForm({ token: "", teamId: "", maxProjects: "3" });
      setShowVercelDialog(false);
      await loadAccounts();
    } catch (error) {
      toast.error("Error saving Vercel account");
    } finally {
      setSubmittingVercel(false);
    }
  };

  const handleSupabaseSave = async () => {
    if (!supabaseForm.token || !supabaseForm.organizationId) {
      toast.error("Token and Organization ID are required");
      return;
    }

    setSubmittingSupabase(true);
    try {
      const res = await fetch("/api/accounts/supabase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: supabaseForm.token,
          organizationId: supabaseForm.organizationId,
          maxProjects: parseInt(supabaseForm.maxProjects) || 3,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        toast.error(error.error || "Failed to save Supabase account");
        return;
      }

      toast.success("Supabase account added");
      setSupabaseForm({ token: "", organizationId: "", maxProjects: "3" });
      setShowSupabaseDialog(false);
      await loadAccounts();
    } catch (error) {
      toast.error("Error saving Supabase account");
    } finally {
      setSubmittingSupabase(false);
    }
  };

  const handleDeleteVercel = async (id: string) => {
    if (!confirm("Delete this account?")) return;
    try {
      const res = await fetch(`/api/accounts/vercel?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const error = await res.json();
        toast.error(error.error || "Failed to delete");
        return;
      }
      toast.success("Account deleted");
      await loadAccounts();
    } catch (error) {
      toast.error("Error deleting account");
    }
  };

  const handleDeleteSupabase = async (id: string) => {
    if (!confirm("Delete this account?")) return;
    try {
      const res = await fetch(`/api/accounts/supabase?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const error = await res.json();
        toast.error(error.error || "Failed to delete");
        return;
      }
      toast.success("Account deleted");
      await loadAccounts();
    } catch (error) {
      toast.error("Error deleting account");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Accounts</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage Vercel and Supabase accounts for automatic deployments</p>
      </div>

      {/* Vercel Section */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <IconCloud className="w-5 h-5 text-blue-600" />
          Vercel
        </h2>

        {loadingVercel ? (
          <div className="flex items-center justify-center py-8">
            <IconLoader className="w-5 h-5 animate-spin" />
          </div>
        ) : vercelAccounts.length === 0 ? (
          <div className="p-4 bg-muted rounded-lg text-sm text-muted-foreground">
            No Vercel accounts added yet
          </div>
        ) : (
          <div className="space-y-3">
            {vercelAccounts.map((account) => (
              <Card key={account.id} className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-medium">{account.email}</p>
                    {account.teamId && <p className="text-xs text-muted-foreground">Team: {account.teamId}</p>}
                    <p className="text-xs text-muted-foreground mt-1">Projects: {account.projectsCount} / {account.maxProjects}</p>
                  </div>
                  <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Active</span>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDeleteVercel(account.id)}
                >
                  <IconTrash className="w-4 h-4 mr-1" />
                  Delete
                </Button>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={showVercelDialog} onOpenChange={setShowVercelDialog}>
          <DialogTrigger asChild>
            <Button className="w-full" variant="outline">
              <IconPlus className="w-4 h-4 mr-2" />
              Add Vercel Account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Vercel Account</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Access Token *</Label>
                <Input
                  type="password"
                  placeholder="vercel_..."
                  value={vercelForm.token}
                  onChange={(e) => setVercelForm({ ...vercelForm, token: e.target.value })}
                  className="mt-2"
                />
              </div>
              <div>
                <Label>Team ID (optional)</Label>
                <Input
                  placeholder="team_..."
                  value={vercelForm.teamId}
                  onChange={(e) => setVercelForm({ ...vercelForm, teamId: e.target.value })}
                  className="mt-2"
                />
              </div>
              <div>
                <Label>Max Projects (default: 3)</Label>
                <Input
                  type="number"
                  min="1"
                  value={vercelForm.maxProjects}
                  onChange={(e) => setVercelForm({ ...vercelForm, maxProjects: e.target.value })}
                  className="mt-2"
                />
              </div>
              <Button
                onClick={handleVercelSave}
                disabled={submittingVercel}
                className="w-full"
              >
                {submittingVercel ? "Saving..." : "Save"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Supabase Section */}
      <div className="space-y-4 border-t pt-6">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <IconServer className="w-5 h-5 text-emerald-600" />
          Supabase
        </h2>

        {loadingSupabase ? (
          <div className="flex items-center justify-center py-8">
            <IconLoader className="w-5 h-5 animate-spin" />
          </div>
        ) : supabaseAccounts.length === 0 ? (
          <div className="p-4 bg-muted rounded-lg text-sm text-muted-foreground">
            No Supabase accounts added yet
          </div>
        ) : (
          <div className="space-y-3">
            {supabaseAccounts.map((account) => (
              <Card key={account.id} className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-medium">{account.email}</p>
                    <p className="text-xs text-muted-foreground">Org: {account.organizationId}</p>
                    <p className="text-xs text-muted-foreground mt-1">Projects: {account.projectsCount} / {account.maxProjects}</p>
                  </div>
                  <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Active</span>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDeleteSupabase(account.id)}
                >
                  <IconTrash className="w-4 h-4 mr-1" />
                  Delete
                </Button>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={showSupabaseDialog} onOpenChange={setShowSupabaseDialog}>
          <DialogTrigger asChild>
            <Button className="w-full" variant="outline">
              <IconPlus className="w-4 h-4 mr-2" />
              Add Supabase Account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Supabase Account</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Personal Access Token (PAT) *</Label>
                <Input
                  type="password"
                  placeholder="sbp_..."
                  value={supabaseForm.token}
                  onChange={(e) => setSupabaseForm({ ...supabaseForm, token: e.target.value })}
                  className="mt-2"
                />
              </div>
              <div>
                <Label>Organization ID or Slug *</Label>
                <Input
                  placeholder="your-org-slug"
                  value={supabaseForm.organizationId}
                  onChange={(e) => setSupabaseForm({ ...supabaseForm, organizationId: e.target.value })}
                  className="mt-2"
                />
              </div>
              <div>
                <Label>Max Projects (default: 3)</Label>
                <Input
                  type="number"
                  min="1"
                  value={supabaseForm.maxProjects}
                  onChange={(e) => setSupabaseForm({ ...supabaseForm, maxProjects: e.target.value })}
                  className="mt-2"
                />
              </div>
              <Button
                onClick={handleSupabaseSave}
                disabled={submittingSupabase}
                className="w-full"
              >
                {submittingSupabase ? "Saving..." : "Save"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
