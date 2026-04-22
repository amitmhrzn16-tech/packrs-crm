<?php

namespace Database\Seeders;

use App\Models\Ticket;
use App\Models\TicketLog;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'admin@packrs.co'],
            [
                'name'     => 'Ops Admin',
                'password' => Hash::make('password'),
                'role'     => 'admin',
                'phone'    => '+977-9800000001',
            ],
        );

        $agents = collect([
            ['name' => 'Riya Shrestha',   'email' => 'riya@packrs.co',   'phone' => '+977-9811111111'],
            ['name' => 'Aarav Gurung',    'email' => 'aarav@packrs.co',  'phone' => '+977-9822222222'],
            ['name' => 'Priya Maharjan',  'email' => 'priya@packrs.co',  'phone' => '+977-9833333333'],
            ['name' => 'Sagar Thapa',     'email' => 'sagar@packrs.co',  'phone' => '+977-9844444444'],
        ])->map(fn ($a) => User::updateOrCreate(
            ['email' => $a['email']],
            [...$a, 'password' => Hash::make('password'), 'role' => 'agent'],
        ));

        $seeds = [
            ['Delayed delivery — customer escalation',    'urgent',  'delayed',    'Kupondole',  'Baluwatar', 'traffic',              14],
            ['Package arrived damaged',                    'high',    'delivered',  'Thamel',     'Patan',     'damaged_package',      8],
            ['Wrong delivery address provided',            'normal',  'in_transit', 'New Road',   'Bhaktapur', null,                   2],
            ['Customer unreachable at doorstep',           'high',    'resolved',   'Kalanki',    'Boudha',    'customer_unavailable', 20],
            ['Rider took wrong route',                     'normal',  'resolved',   'Lagankhel',  'Jawalakhel','rider_error',          32],
            ['Out for delivery — ETA 10 min',              'low',     'out_for_delivery', 'Durbar Marg', 'Maharajgunj', null,          1],
            ['Package lost in transit',                    'urgent',  'delayed',    'Sundhara',   'Balaju',    null,                   6],
            ['Customer requested reschedule',              'normal',  'resolved',   'Chabahil',   'Gaushala',  'other',                18],
        ];

        foreach ($seeds as $i => [$subject, $priority, $status, $pickup, $delivery, $cause, $hoursAgo]) {
            $agent    = $agents[$i % $agents->count()];
            $resolved = in_array($status, ['resolved', 'delivered'], true);
            $createdAt = now()->subHours($hoursAgo);

            $ticket = Ticket::create([
                'tracking_code'    => Ticket::generateTrackingCode(),
                'customer_name'    => ['Ayesha Tamang', 'Bikash Rai', 'Sneha Kc', 'Dipesh Shakya', 'Mina Basnet', 'Rohan Malla'][$i % 6],
                'customer_phone'   => '+977-98' . str_pad((string)($i * 7), 8, '0', STR_PAD_LEFT),
                'pickup_address'   => $pickup,
                'delivery_address' => $delivery,
                'subject'          => $subject,
                'description'      => 'Automatically seeded demo ticket.',
                'priority'         => $priority,
                'status'           => $status,
                'assigned_to'      => $agent->id,
                'created_by'       => $admin->id,
                'assigned_at'      => $createdAt->copy()->addMinutes(2),
                'resolved_at'      => $resolved ? $createdAt->copy()->addHours(max(1, $hoursAgo - 1)) : null,
                'root_cause'       => $cause,
                'resolution_notes' => $resolved ? 'Resolved per ops playbook.' : null,
                'created_at'       => $createdAt,
                'updated_at'       => $createdAt,
            ]);

            TicketLog::create([
                'ticket_id'  => $ticket->id, 'actor_type' => User::class, 'actor_id' => $admin->id,
                'event'      => 'created', 'to_value' => 'created',
                'comment'    => "Ticket created by {$admin->name}",
                'created_at' => $createdAt, 'updated_at' => $createdAt,
            ]);
            TicketLog::create([
                'ticket_id'  => $ticket->id, 'actor_type' => User::class, 'actor_id' => $admin->id,
                'event'      => 'assigned', 'to_value' => (string) $agent->id,
                'comment'    => "Assigned to {$agent->name}",
                'created_at' => $createdAt->copy()->addMinutes(2),
                'updated_at' => $createdAt->copy()->addMinutes(2),
            ]);
            if ($resolved) {
                TicketLog::create([
                    'ticket_id'  => $ticket->id, 'actor_type' => User::class, 'actor_id' => $agent->id,
                    'event'      => 'resolved', 'from_value' => 'in_transit', 'to_value' => 'resolved',
                    'comment'    => 'Resolved per ops playbook.',
                    'created_at' => $ticket->resolved_at, 'updated_at' => $ticket->resolved_at,
                ]);
            }
        }

        $token = $admin->createToken('demo')->plainTextToken;
        $this->command->info('Demo admin token: ' . $token);
    }
}
