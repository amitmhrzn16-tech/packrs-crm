# Notification Templates

Professional copy for the Slack + WhatsApp integrations wired into `TicketAssignmentService` and `WhatsAppService`.

## Slack — #support-tickets

Rendered by `App\Notifications\NewTicketSlackNotification`. Color-coded by priority.

**New ticket**
```
:package: *New ticket* — `PKR-7A3F9B21` · priority *URGENT*

Delayed delivery — customer escalation
────────────────────────────────────
Customer   Ayesha Tamang (+977-98XXXXXXXX)
Channel    WhatsApp
Category   Delayed delivery
Pickup     Kupondole, Lalitpur
Delivery   Baluwatar, Kathmandu
Assignee   @riya (Riya Shrestha)
Status     IN TRANSIT
```

**Resolution**
```
:white_check_mark: *Ticket resolved* — `PKR-7A3F9B21`
Root cause: _Customer unavailable_
Resolution time: 2h 14m · resolved by @riya
```

## WhatsApp — approved templates

Register these in WhatsApp Business Manager before production use.

### 1. `packrs_ticket_assigned`

> Hi {{1}},
> Your Packrs delivery *{{2}}* has been assigned to our support agent, *{{3}}*. They'll reach out shortly on *{{4}}* if we need anything from you.
> — Team Packrs

Variables: `customer_name`, `tracking_code`, `agent_name`, `agent_phone`.

### 2. `packrs_status_update`

> Hi {{1}},
> Update on your delivery *{{2}}*: current status is *{{3}}*.
> Track live: https://packrs.co/t/{{2}}
> — Team Packrs

Variables: `customer_name`, `tracking_code`, `status_label`.

### 3. `packrs_ticket_resolved`

> Hi {{1}},
> Your support ticket for delivery *{{2}}* has been closed. Thanks for your patience — we'd love 30 seconds of your feedback: https://packrs.co/feedback/{{2}}
> — Team Packrs

Variables: `customer_name`, `tracking_code`.

## Copy principles

- Always lead with the customer's name and the tracking code — that's what they scan for.
- Never expose internal agent IDs or raw status strings (`in_transit` → `In Transit`).
- Keep each message under 320 characters so it previews fully in a push notification.
- Add a single, clear next step (track link, feedback link, or a contact number).
