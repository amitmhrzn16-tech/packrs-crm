<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $ticket->tracking_code }} — {{ $ticket->subject }}</title>
    <style>
        @page { size: A4; margin: 20mm; }
        * { box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 40px;
            font-size: 13px;
            line-height: 1.5;
        }
        .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 18px; margin-bottom: 24px; }
        .brand { display: flex; align-items: center; gap: 12px; }
        .brand-mark { width: 40px; height: 40px; border-radius: 10px; background: #4f46e5; color: white; display: grid; place-items: center; font-weight: 700; }
        .brand-text strong { font-size: 16px; display: block; }
        .brand-text span { font-size: 11px; color: #64748b; }
        .meta { text-align: right; font-size: 11px; color: #475569; }
        .meta .code { font-family: 'SF Mono', Consolas, monospace; font-size: 14px; color: #0f172a; font-weight: 600; }
        h1 { font-size: 22px; margin: 0 0 8px; }
        .badges { display: inline-flex; gap: 6px; margin-bottom: 18px; }
        .badge { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; border: 1px solid #e2e8f0; }
        .badge-status { background: #eff6ff; color: #1d4ed8; border-color: #dbeafe; }
        .badge-priority-urgent { background: #fef2f2; color: #991b1b; border-color: #fecaca; }
        .badge-priority-high   { background: #fff7ed; color: #c2410c; border-color: #fed7aa; }
        .badge-priority-normal { background: #f1f5f9; color: #334155; border-color: #e2e8f0; }
        .badge-priority-low    { background: #f1f5f9; color: #64748b; border-color: #e2e8f0; }
        .section { margin-top: 22px; page-break-inside: avoid; }
        .section h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin: 0 0 10px; font-weight: 700; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .field { padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
        .field-label { font-size: 10px; text-transform: uppercase; color: #64748b; letter-spacing: 0.05em; font-weight: 600; margin-bottom: 3px; }
        .field-value { font-size: 13px; color: #0f172a; }
        .description { white-space: pre-wrap; padding: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
        .timeline { border-left: 2px solid #cbd5e1; padding-left: 16px; }
        .log { margin-bottom: 14px; position: relative; }
        .log::before { content: ''; width: 10px; height: 10px; border-radius: 50%; background: #4f46e5; position: absolute; left: -22px; top: 3px; }
        .log-head { font-size: 11px; color: #64748b; margin-bottom: 4px; }
        .log-head strong { color: #0f172a; }
        .log-body { font-size: 13px; padding: 8px 10px; background: #f8fafc; border-radius: 6px; }
        .footer { margin-top: 32px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8; text-align: center; }
        .print-action { position: fixed; top: 16px; right: 16px; background: #4f46e5; color: white; padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; border: none; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3); }
        @media print {
            .print-action { display: none; }
            body { padding: 0; }
        }
    </style>
</head>
<body>
    <button class="print-action" onclick="window.print()">Save as PDF / Print</button>

    <div class="header">
        <div class="brand">
            <div class="brand-mark">P</div>
            <div class="brand-text">
                <strong>Packrs CRM</strong>
                <span>Courier Operations</span>
            </div>
        </div>
        <div class="meta">
            <div class="code">{{ $ticket->tracking_code }}</div>
            <div>Generated {{ now()->format('M j, Y · H:i') }}</div>
        </div>
    </div>

    <h1>{{ $ticket->subject }}</h1>
    <div class="badges">
        <span class="badge badge-status">{{ str_replace('_', ' ', $ticket->status) }}</span>
        <span class="badge badge-priority-{{ $ticket->priority }}">{{ $ticket->priority }}</span>
    </div>

    <div class="section">
        <h2>Customer</h2>
        <div class="grid">
            <div class="field">
                <div class="field-label">Name</div>
                <div class="field-value">{{ $ticket->customer_name }}</div>
            </div>
            <div class="field">
                <div class="field-label">Phone</div>
                <div class="field-value">{{ $ticket->customer_phone }}</div>
            </div>
            @if ($ticket->customer_email)
                <div class="field">
                    <div class="field-label">Email</div>
                    <div class="field-value">{{ $ticket->customer_email }}</div>
                </div>
            @endif
            @if ($ticket->vendor)
                <div class="field">
                    <div class="field-label">Vendor</div>
                    <div class="field-value">{{ $ticket->vendor->name }}</div>
                </div>
            @endif
        </div>
    </div>

    <div class="section">
        <h2>Intake</h2>
        <div class="grid">
            <div class="field">
                <div class="field-label">Channel</div>
                <div class="field-value">{{ $ticket->channelLabel() ?? '—' }}</div>
            </div>
            <div class="field">
                <div class="field-label">Type</div>
                <div class="field-value">{{ $ticket->contactTypeLabel() ?? '—' }}</div>
            </div>
            <div class="field">
                <div class="field-label">Issue category</div>
                <div class="field-value">{{ $ticket->issueCategoryLabel() ?? '—' }}</div>
            </div>
            <div class="field">
                <div class="field-label">Received</div>
                <div class="field-value">{{ $ticket->created_at->format('M j, Y · H:i') }}</div>
            </div>
        </div>
    </div>

    <div class="section">
        <h2>Route</h2>
        <div class="grid">
            <div class="field">
                <div class="field-label">Pickup</div>
                <div class="field-value">{{ $ticket->pickup_address }}</div>
            </div>
            <div class="field">
                <div class="field-label">Delivery</div>
                <div class="field-value">{{ $ticket->delivery_address }}</div>
            </div>
        </div>
    </div>

    <div class="section">
        <h2>Ownership</h2>
        <div class="grid">
            <div class="field">
                <div class="field-label">Assigned to</div>
                <div class="field-value">{{ $ticket->assignee->name ?? '—' }}</div>
            </div>
            <div class="field">
                <div class="field-label">Created by</div>
                <div class="field-value">{{ $ticket->creator->name ?? '—' }}</div>
            </div>
            <div class="field">
                <div class="field-label">Escalated to</div>
                <div class="field-value">
                    {{ $ticket->escalatedTo->name ?? '—' }}
                    @if ($ticket->escalated_at)
                        <span style="color:#64748b;">· {{ $ticket->escalated_at->format('M j, Y · H:i') }}</span>
                    @endif
                </div>
            </div>
            <div class="field">
                <div class="field-label">Created</div>
                <div class="field-value">{{ $ticket->created_at->format('M j, Y · H:i') }}</div>
            </div>
            @if ($ticket->resolved_at)
                <div class="field">
                    <div class="field-label">Resolved</div>
                    <div class="field-value">{{ $ticket->resolved_at->format('M j, Y · H:i') }}</div>
                </div>
            @endif
        </div>
    </div>

    @if ($ticket->description)
        <div class="section">
            <h2>Description</h2>
            <div class="description">{{ $ticket->description }}</div>
        </div>
    @endif

    @if ($ticket->root_cause || $ticket->resolution_notes)
        <div class="section">
            <h2>Resolution</h2>
            @if ($ticket->root_cause)
                <div class="field" style="margin-bottom: 10px;">
                    <div class="field-label">Root cause</div>
                    <div class="field-value">{{ str_replace('_', ' ', $ticket->root_cause) }}</div>
                </div>
            @endif
            @if ($ticket->resolution_notes)
                <div class="description">{{ $ticket->resolution_notes }}</div>
            @endif
        </div>
    @endif

    @if ($ticket->logs->isNotEmpty())
        <div class="section">
            <h2>Activity timeline</h2>
            <div class="timeline">
                @foreach ($ticket->logs as $log)
                    <div class="log">
                        <div class="log-head">
                            <strong>{{ $log->actor?->name ?? 'System' }}</strong>
                            · {{ str_replace('_', ' ', $log->event) }}
                            · {{ $log->created_at->format('M j · H:i') }}
                        </div>
                        @if ($log->comment)
                            <div class="log-body">{{ $log->comment }}</div>
                        @endif
                    </div>
                @endforeach
            </div>
        </div>
    @endif

    <div class="footer">
        Packrs CRM · {{ $ticket->tracking_code }} · Exported {{ now()->toIso8601String() }}
    </div>
</body>
</html>
