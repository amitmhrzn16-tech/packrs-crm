import { useQuery } from '@tanstack/react-query';
import { ticketsApi } from './api';

// Fallbacks so the selects still render if /tickets/options has not loaded.
// Keep in step with config/tickets.php — the API is the source of truth.
const FALLBACK = {
  channels: [
    { value: 'whatsapp',  label: 'WhatsApp' },
    { value: 'viber',     label: 'Viber' },
    { value: 'phone',     label: 'Phone call' },
    { value: 'email',     label: 'Email' },
    { value: 'facebook',  label: 'Facebook' },
    { value: 'instagram', label: 'Instagram' },
    { value: 'walk_in',   label: 'Walk-in' },
    { value: 'slack',     label: 'Slack' },
    { value: 'web',       label: 'Web / CRM' },
  ],
  contact_types: [
    { value: 'customer', label: 'Customer' },
    { value: 'vendor',   label: 'Vendor' },
    { value: 'client',   label: 'Client' },
    { value: 'rider',    label: 'Rider' },
    { value: 'internal', label: 'Internal' },
  ],
  issue_categories: [
    { value: 'delivery_status',  label: 'Delivery status' },
    { value: 'delayed_delivery', label: 'Delayed delivery' },
    { value: 'damaged_parcel',   label: 'Damaged parcel' },
    { value: 'lost_parcel',      label: 'Lost parcel' },
    { value: 'wrong_address',    label: 'Wrong address' },
    { value: 'pickup_request',   label: 'Pickup request' },
    { value: 'return_request',   label: 'Return request' },
    { value: 'refund_billing',   label: 'Refund / billing' },
    { value: 'rider_behaviour',  label: 'Rider behaviour' },
    { value: 'cod_remittance',   label: 'COD remittance' },
    { value: 'general_enquiry',  label: 'General enquiry' },
    { value: 'other',            label: 'Other' },
  ],
};

export function useTicketOptions(enabled = true) {
  const { data } = useQuery({
    queryKey: ['ticket-options'],
    queryFn:  () => ticketsApi.options(),
    staleTime: 5 * 60_000,
    enabled,
  });

  const live = data?.data ?? {};
  return {
    channels:         live.channels?.length         ? live.channels         : FALLBACK.channels,
    contactTypes:     live.contact_types?.length    ? live.contact_types    : FALLBACK.contact_types,
    issueCategories:  live.issue_categories?.length ? live.issue_categories : FALLBACK.issue_categories,
  };
}
