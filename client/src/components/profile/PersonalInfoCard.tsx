// components/profile/PersonalInfoCard.tsx
import { useState } from "react";
import { User, Mail, Calendar, Edit2, Check, X } from "lucide-react";
import { UserProfile } from "./UsageCard";


interface PersonalInfoCardProps {
  profile: UserProfile;
  onUpdateProfile: (name: string) => Promise<void>;
  saving: boolean;
}

export const PersonalInfoCard = ({ profile, onUpdateProfile, saving }: PersonalInfoCardProps) => {
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState(profile.name);

  const handleSave = async () => {
    await onUpdateProfile(editName);
    setEditingProfile(false);
  };

  const handleCancel = () => {
    setEditingProfile(false);
    setEditName(profile.name);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
          <User className="w-5 h-5" />
          Personal Information
        </h2>
        {!editingProfile && (
          <button
            onClick={() => setEditingProfile(true)}
            className="p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-zinc-300 mb-2">
            Full Name
          </label>
          {editingProfile ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="flex-1 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-600 focus:border-transparent"
              />
              <button
                onClick={handleSave}
                disabled={saving}
                className="p-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Check className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={handleCancel}
                className="p-2 bg-zinc-700 hover:bg-zinc-600 text-zinc-300 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="text-zinc-100">{profile.name || "Not set"}</div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-300 mb-2">
            Email
          </label>
          <div className="flex items-center gap-3 text-zinc-100">
            <Mail className="w-4 h-4 text-zinc-500" />
            {profile.email}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-300 mb-2">
            Member Since
          </label>
          <div className="flex items-center gap-3 text-zinc-100">
            <Calendar className="w-4 h-4 text-zinc-500" />
            {profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : "Unknown"}
          </div>
        </div>
      </div>
    </div>
  );
};