<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RoleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($this->canManage($request), 403);

        $roles = Role::with('permissions:id,key,module,label')
            ->withCount('users')
            ->orderBy('name')
            ->get()
            ->map(fn ($r) => [
                'id'             => $r->id,
                'name'           => $r->name,
                'label'          => $r->label,
                'description'    => $r->description,
                'is_system'      => $r->is_system,
                'users_count'    => $r->users_count,
                'permission_ids' => $r->permissions->pluck('id'),
                'permissions'    => $r->permissions,
            ]);

        return response()->json([
            'data'        => $roles,
            'permissions' => Permission::orderBy('module')->orderBy('key')->get(['id', 'key', 'module', 'label']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($this->canManage($request), 403);

        $data = $request->validate([
            'name'          => ['required', 'string', 'max:64', 'unique:roles,name', 'regex:/^[a-z0-9_\-]+$/'],
            'label'         => ['required', 'string', 'max:120'],
            'description'   => ['nullable', 'string'],
            'permission_ids'=> ['array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);

        $role = Role::create([
            'name'        => $data['name'],
            'label'       => $data['label'],
            'description' => $data['description'] ?? null,
            'is_system'   => false,
        ]);

        $role->permissions()->sync($data['permission_ids'] ?? []);

        return response()->json(['data' => $role->load('permissions')], 201);
    }

    public function update(Request $request, Role $role): JsonResponse
    {
        abort_unless($this->canManage($request), 403);

        $data = $request->validate([
            'label'            => ['sometimes', 'string', 'max:120'],
            'description'      => ['sometimes', 'nullable', 'string'],
            'permission_ids'   => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);

        if (isset($data['label'])) {
            $role->label = $data['label'];
        }
        if (array_key_exists('description', $data)) {
            $role->description = $data['description'];
        }
        $role->save();

        if (array_key_exists('permission_ids', $data)) {
            if ($role->is_system && $role->name === 'admin') {
                // Admin role is frozen to all permissions
                $role->permissions()->sync(Permission::pluck('id'));
            } else {
                $role->permissions()->sync($data['permission_ids']);
            }
        }

        return response()->json(['data' => $role->fresh('permissions')]);
    }

    public function destroy(Request $request, Role $role): JsonResponse
    {
        abort_unless($this->canManage($request), 403);
        abort_if($role->is_system, 422, 'System roles cannot be deleted.');
        abort_if($role->users()->exists(), 422, 'Cannot delete a role that still has users assigned.');

        $role->delete();
        return response()->json(null, 204);
    }

    private function canManage(Request $request): bool
    {
        $user = $request->user();
        return $user && ($user->isAdmin() || $user->hasPermission('settings.manage'));
    }
}
