# Tareas para el loop

Cada archivo `.md` de esta carpeta es una tarea que `scripts/loop.ps1` puede ejecutar.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/loop.ps1 -TaskFile tasks/mi-tarea.md
```

Tambien acepta texto directo:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/loop.ps1 -Task "Corrige los tipos de src/types/models.ts"
```

## Que hace

1. Crea una rama `loop/<slug>-<fecha>` y un worktree aislado (por defecto en `~/emdash/worktrees`). No toca `main`.
2. Copia `.opencode/agents` al worktree (OpenCode descubre la config desde el directorio de trabajo).
3. Enlaza `node_modules` con una junction al checkout principal (o `-Install` para `npm ci`).
4. Lanza `opencode run --agent implementer` con el modelo indicado y un brief en `.loop/attempt-N.md`.
5. Corre `scripts/verify.ps1` en el worktree. Si falla, reintenta con el error real (maximo `-MaxAttempts`, por defecto 3).
6. Bloquea el resultado si el agente toca archivos protegidos o rutas fuera de `-AllowedPaths`.
7. Pasa el diff y la salida de verify a `--agent reviewer` con **otro modelo**.
8. Devuelve exit 0 solo si el revisor responde `APPROVED`.

No hace commit ni push. El worktree queda para que revises el diff.

## Opciones utiles

| Opcion | Efecto |
| --- | --- |
| `-DryRun` | Prepara worktree + junction + verify, sin llamar a ningun modelo |
| `-ImplementerModel` / `-ReviewerModel` | Deben ser distintos o el loop aborta |
| `-RequireDifferentProvider` | Aborta si implementador y revisor comparten proveedor |
| `-MaxAttempts 3` | Intentos de implementacion antes de fallar |
| `-TimeoutMinutes 20` | Limite por llamada de agente |
| `-RequireClean` | Aborta si el checkout principal tiene cambios sin commitear |
| `-AllowedPaths 'src/*'` | Restringe los archivos que el implementador puede tocar |
| `-Install` | Corre `npm ci` en el worktree en vez de la junction |
| `-Name mi-caso` | Nombre corto para rama y worktree |

## Archivos protegidos (fallan el loop si se tocan)

`opencode.json(c)`, `.opencode/*`, `.github/*`, `package-lock.json`, `scripts/loop.ps1`, `scripts/verify.ps1`, `scripts/review.ps1`, `scripts/opencode-lib.ps1`, `*.env*` y `.loop/*`.

## Notas

- Los cambios sin commitear del checkout principal **no** entran al worktree: se parte del ultimo commit de la rama base.
- `package.json` si se puede modificar (algunas tareas lo necesitan), pero requiere revision humana.
- El log de cada corrida queda en `%TEMP%\opencode\loops\loop-*.json`.
- Agentes y proveedores disponibles: `agents/registry.json` y `scripts/agents.ps1`.
