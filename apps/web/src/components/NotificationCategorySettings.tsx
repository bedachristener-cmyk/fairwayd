import { useEffect, useState } from "react";
import {
  fetchNotificationCategoryPreferences,
  saveNotificationCategoryPreferences,
  type NotificationCategory,
  type NotificationCategoryPreferences,
} from "../api/notifications";

const rows: { key: NotificationCategory; label: string; description: string }[] = [
  { key: "trip", label: "Trip changes", description: "Times, meeting points and documents" },
  { key: "comments", label: "Comments and replies", description: "Comments on your posts and replies" },
  { key: "postLikes", label: "Post likes", description: "Likes on your posts" },
  { key: "commentLikes", label: "Comment likes", description: "Likes on your comments" },
  { key: "follows", label: "Followers and requests", description: "Follow activity and requests" },
  { key: "activity", label: "Other activity", description: "General updates" },
];

export default function NotificationCategorySettings({ token }: { token: string }) {
  const [value, setValue] = useState<NotificationCategoryPreferences | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    setError("");
    fetchNotificationCategoryPreferences(token)
      .then(v => { if (active) setValue(v); })
      .catch(() => { if (active) setError("Could not load notification preferences."); });
    return () => { active = false; };
  }, [token]);

  const change = (category: NotificationCategory, channel: "inApp" | "push", checked: boolean) => {
    setSaved(false);
    setValue(current => {
      if (!current) return current;
      const next = { ...current[category], [channel]: checked };
      if (channel === "inApp" && !checked) next.push = false;
      return { ...current, [category]: next };
    });
  };

  async function save() {
    if (!value || saving) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      setValue(await saveNotificationCategoryPreferences(token, value));
      setSaved(true);
    } catch {
      setError("Could not save notification preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ border: "1px solid var(--border)", borderRadius: 20, padding: 16, display: "grid", gap: 12 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 17 }}>Notification settings</h2>
        <p style={{ color: "var(--sub)", fontSize: 12, margin: "4px 0 0" }}>
          Choose which updates appear in Fairwayd and which send a push notification.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 58px 58px", gap: 8, fontSize: 12, color: "var(--sub)" }}>
        <span>Category</span><span>In-app</span><span>Push</span>
      </div>
      {rows.map(row => (
        <div key={row.key} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 58px 58px", gap: 8, alignItems: "center", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
          <div style={{ minWidth: 0 }}>
            <strong style={{ fontSize: 13 }}>{row.label}</strong>
            <div style={{ fontSize: 11, color: "var(--sub)" }}>{row.description}</div>
          </div>
          <label aria-label={row.label + " in-app"} style={{ textAlign: "center" }}>
            <input type="checkbox" disabled={!value} checked={value?.[row.key].inApp ?? false} onChange={e => change(row.key, "inApp", e.target.checked)} />
          </label>
          <label aria-label={row.label + " push"} style={{ textAlign: "center" }}>
            <input type="checkbox" disabled={!value?.[row.key].inApp} checked={value?.[row.key].push ?? false} onChange={e => change(row.key, "push", e.target.checked)} />
          </label>
        </div>
      ))}
      {error ? <p role="alert" style={{ color: "var(--danger, #c45)", fontSize: 12 }}>{error}</p> : null}
      {saved ? <p role="status" style={{ fontSize: 12 }}>Preferences saved.</p> : null}
      <button type="button" disabled={!value || saving} onClick={() => void save()} style={{ padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", fontWeight: 700 }}>
        {saving ? "Saving..." : "Save notification preferences"}
      </button>
    </section>
  );
}
