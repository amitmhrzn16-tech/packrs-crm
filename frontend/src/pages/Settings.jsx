import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Slack, MessageSquare, Building2, Save, LogOut, KeyRound } from 'lucide-react';
import { authApi } from '../lib/api';

export default function Settings() {
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    org_name:        'Packrs Courier Co.',
    support_email:   'support@packrs.co',
    slack_webhook:   'https://hooks.slack.com/services/…',
    slack_channel:   '#support-tickets',
    whatsapp_token:  '',
    whatsapp_from:   '',
    notify_on_new:   true,
    notify_on_resolve: true,
    notify_on_sla:   true,
  });

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    setSaved(false);
  };

  const logout = async () => {
    await authApi.logout();
    localStorage.removeItem('packrs_token');
    location.reload();
  };

  const onSave = (e) => {
    e.preventDefault();
    // In production this would POST /api/settings. For now we just flash confirmation.
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500">Integrations and notification rules for the operations team.</p>
        </div>
        <button onClick={logout} className="btn-secondary text-red-600">
          <LogOut size={14} /> Sign out
        </button>
      </div>

      <form onSubmit={onSave} className="space-y-5">
        <Section icon={Building2} title="Organization" subtitle="Shown on customer-facing notifications.">
          <Grid>
            <Input label="Organization name" value={form.org_name} onChange={set('org_name')} />
            <Input label="Support email" type="email" value={form.support_email} onChange={set('support_email')} />
          </Grid>
        </Section>

        <Section icon={Slack} title="Slack" subtitle="Push alerts to your ops channel when new tickets land.">
          <Grid>
            <Input span label="Webhook URL" value={form.slack_webhook} onChange={set('slack_webhook')} />
            <Input label="Channel" value={form.slack_channel} onChange={set('slack_channel')} />
          </Grid>
        </Section>

        <Section icon={MessageSquare} title="WhatsApp Business" subtitle="Credentials for automated customer messaging.">
          <Grid>
            <Input span label="Bearer token" type="password" value={form.whatsapp_token} onChange={set('whatsapp_token')} placeholder="EAAx… (from Meta Business)" icon={KeyRound} />
            <Input label="Sender phone ID" value={form.whatsapp_from} onChange={set('whatsapp_from')} />
          </Grid>
        </Section>

        <Section icon={Bell} title="Notifications" subtitle="Toggle which events trigger outgoing messages.">
          <div className="space-y-2">
            <Toggle label="New ticket created"    checked={form.notify_on_new}     onChange={set('notify_on_new')} />
            <Toggle label="Ticket resolved"       checked={form.notify_on_resolve} onChange={set('notify_on_resolve')} />
            <Toggle label="SLA breach (>2h open)" checked={form.notify_on_sla}     onChange={set('notify_on_sla')} />
          </div>
        </Section>

        <div className="flex items-center justify-end gap-3">
          {saved && (
            <motion.span
              initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }}
              className="text-sm text-emerald-600 font-medium"
            >
              ✓ Saved
            </motion.span>
          )}
          <button type="submit" className="btn-primary">
            <Save size={16} /> Save changes
          </button>
        </div>
      </form>
    </div>
  );
}

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="card p-6">
      <div className="flex items-start gap-3 mb-5">
        <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 grid place-items-center">
          <Icon size={18} />
        </div>
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Grid({ children }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>;
}

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

function Input({ label, span = false, icon: Icon, ...props }) {
  return (
    <label className={`block ${span ? 'md:col-span-2' : ''}`}>
      <span className="block text-xs font-medium uppercase tracking-wider text-slate-500 mb-1.5">{label}</span>
      <div className="relative">
        {Icon && <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />}
        <input className={`${inputCls} ${Icon ? 'pl-9' : ''}`} {...props} />
      </div>
    </label>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      <span className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${checked ? 'bg-indigo-600' : 'bg-slate-300'}`}>
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${checked ? 'translate-x-4' : 'translate-x-0.5'}`} />
        <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      </span>
    </label>
  );
}
