"use client";

import { Building2, Code2, Handshake, Leaf, MapPin } from "lucide-react";
import { useState } from "react";
import { completeOnboarding } from "@/app/onboarding/actions";
import { MediaUploadField } from "@/components/media-upload-field";

const roles = [
  { name: "Founder", icon: Leaf },
  { name: "Investor", icon: Building2 },
  { name: "Builder", icon: Code2 },
  { name: "Community Partner", icon: Handshake },
] as const;

export function OnboardingFlow({ error, next }: { error?: string; next: string }) {
  const [role, setRole] = useState<(typeof roles)[number]["name"]>("Founder");

  return (
    <main className="onboarding-main">
      <div className="onboarding-top">
        <span>Profile setup</span><div className="progress-track" aria-label="Profile setup"><span /></div>
      </div>
      <form action={completeOnboarding} className="onboarding-content">
        <h1 className="display">Tell us where you are building from.</h1>
        <p>This helps shape the rooms, people, and events you see.</p>
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="next" value={next} />
        <div className="role-choices" role="group" aria-label="How do you participate?">
          {roles.map(({ name, icon: Icon }) => (
            <button key={name} className="role-choice" type="button" aria-pressed={role === name} onClick={() => setRole(name)}>
              <Icon strokeWidth={1.45} /><b>{name}</b>
            </button>
          ))}
        </div>
        <div className="onboarding-fields">
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="onboarding-profile-fields">
            <label className="form-field"><span>Your name</span><input name="displayName" required minLength={2} maxLength={120} placeholder="How should the community know you?" /></label>
            <label className="form-field"><span>Profile handle</span><input name="handle" required minLength={3} maxLength={31} pattern="[a-z0-9][a-z0-9-]{2,30}" placeholder="e.g. ananya-reddy" /></label>
          </div>
          <label className="form-field"><span><MapPin size={17} style={{ verticalAlign: "-3px", marginRight: 8 }} />Your location</span>
            <select name="location" defaultValue="kurnool" aria-label="Your location"><option value="kurnool">Kurnool, Andhra Pradesh</option><option value="world">Elsewhere / globally</option></select>
          </label>
          <MediaUploadField name="avatarImage" label="Profile photo" hint="Optional — a real face makes introductions easier." />
          <div className="onboarding-actions">
            <button className="button button-primary" type="submit">Create my profile →</button>
            <small>Your {role.toLowerCase()} profile is yours to change anytime.</small>
          </div>
        </div>
      </form>
    </main>
  );
}
