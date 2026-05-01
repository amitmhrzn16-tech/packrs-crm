<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name', 'email', 'password', 'role', 'role_id', 'phone', 'slack_member_id', 'is_active',
    ];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password'          => 'hashed',
            'is_active'         => 'boolean',
        ];
    }

    public function assignedTickets(): HasMany
    {
        return $this->hasMany(Ticket::class, 'assigned_to');
    }

    public function createdTickets(): HasMany
    {
        return $this->hasMany(Ticket::class, 'created_by');
    }

    public function ticketLogs(): MorphMany
    {
        return $this->morphMany(TicketLog::class, 'actor');
    }

    public function performance(): HasMany
    {
        return $this->hasMany(StaffPerformance::class);
    }

    public function todos(): HasMany
    {
        return $this->hasMany(Todo::class);
    }

    public function customRole(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function isAdmin(): bool
    {
        if ($this->role === 'admin') {
            return true;
        }

        $role = $this->resolveRoleWithPermissions();
        return $role?->name === 'admin';
    }

    public function canManageTickets(): bool
    {
        return in_array($this->role, ['admin', 'manager', 'agent'], true);
    }

    public function hasPermission(string $key): bool
    {
        if ($this->isAdmin()) {
            return true;
        }
        $role = $this->resolveRoleWithPermissions();
        if (!$role) {
            return false;
        }
        return $role->permissions->contains('key', $key);
    }

    public function permissionKeys(): array
    {
        if ($this->isAdmin()) {
            return Permission::pluck('key')->all();
        }
        $role = $this->resolveRoleWithPermissions();
        return $role ? $role->permissions->pluck('key')->all() : [];
    }

    private function resolveRoleWithPermissions(): ?Role
    {
        if ($this->role_id) {
            if ($this->relationLoaded('customRole')) {
                $role = $this->getRelation('customRole');
                if ($role && !$role->relationLoaded('permissions')) {
                    $role->load('permissions');
                }
                return $role;
            }
            return $this->customRole()->with('permissions')->first();
        }

        if ($this->role) {
            return Role::with('permissions')->where('name', $this->role)->first();
        }

        return null;
    }
}
