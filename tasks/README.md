# Tareas para el loop

## Uso global: `/task`

Una vez desplegado (`scripts/install.ps1`), en cualquier proyecto:

```text
/task Corrige el bug de paginacion en src/services/items.ts
```

El comando global escribe la tarea en `.loop/task.md`, lanza el motor en segundo plano y hace polling con `status.ps1`. Al terminar reporta `APPROVED`, `REJECTED`, `GUARDRAIL_BLOCKED`, `TIMEOUT`, `FAILED` o `NEEDS_HUMAN`, y deja la ruta del worktree. No hace commit ni aplica el diff.

## Uso directo del motor

Tambien se puede llamar al script sin pasar por OpenCode:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/loop.ps1 -RepoRoot "C:\ruta\repo" -TaskFile tasks/mi-tarea.md -RunId mi-run
```

Texto directo:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/loop.ps1 -RepoRoot "C:\ruta\repo" -Task "Corrige los tipos de src/types/models.ts"
```

## Que hace

1. Resuelve el repo (`-RepoRoot`, el `git` actual, o el padre del script) y crea una rama `loop/<slug>-<fecha>` + worktree aislado (por defecto en `~/emdash/worktrees`). No toca `main`.
2. Copia `.opencode/agents` al worktree si existe (OpenCode descubre la config desde el directorio de trabajo).
3. Si hay `package.json`, enlaza `node_modules` con una junction al checkout principal (o `-Install` para `npm ci`).
4. Lanza `opencode run --agent implementer` con un brief en `.loop/attempt-N.md`.
5. Corre `verify.ps1` en el worktree. Es multi-stack (Node, Python, .NET, Go, Rust) y acepta override por `.opencode/loop.json`.
6. Bloquea el resultado si el agente toca archivos protegidos o rutas fuera de `-AllowedPaths`.
7. Pasa el diff y la salida de verify a `--agent reviewer` con **otro modelo**.
8. Devuelve exit 0 solo si verify pasa y el revisor responde `APPROVED`.

No hace commit ni push. El worktree queda para que revises el diff.

## Estados y codigos de salida

| Estado | Exit | Significado |
| --- | --- | --- |
| `APPROVED` | 0 | verify en 0 y revisor de acuerdo |
| `REJECTED` | 1 | verify en 0 pero el revisor rechaza |
| `FAILED` | 1 | se agotaron los intentos sin verify en 0 |
| `GUARDRAIL_BLOCKED` | 1 | se tocaron rutas protegidas o fuera de alcance |
| `TIMEOUT` | 1 | un paso de verify agoto su tiempo |
| `NEEDS_HUMAN` | 3 | el proyecto no tiene verificador automatico: **nunca** se autoaprueba |

## Verify por proyecto

El verificador se elige en este orden:

1. `.opencode/loop.json` con `{ "verify": ["comando", { "name": "x", "command": "y" }] }`.
2. Deteccion automatica: `package.json` (scripts `typecheck`/`types`/`lint`/`test`), Python (`pytest`/`compileall`), .NET (`dotnet test`/`build`), Go (`go vet`/`go test`), Rust (`cargo check`/`test`).
3. Si no detecta nada: `NEEDS_HUMAN` (exit 3).

## Opciones utiles

| Opcion | Efecto |
| --- | --- |
| `-DryRun` | Prepara worktree + junction + verify, sin llamar a ningun modelo |
| `-RunId <id>` | Identificador de la corrida (log y `status.json`) |
| `-LogDir <ruta>` | Carpeta base de logs; por defecto `%TEMP%\opencode\loops` |
| `-ImplementerModel` / `-ReviewerModel` | Deben ser distintos o el loop aborta |
| `-RequireDifferentProvider` | Aborta si implementador y revisor comparten proveedor |
| `-MaxAttempts 3` | Intentos de implementacion antes de fallar |
| `-TimeoutMinutes 20` | Limite por llamada de agente |
| `-RequireClean` | Aborta si el checkout principal tiene cambios sin commitear |
| `-AllowedPaths 'src/*'` | Restringe los archivos que el implementador puede tocar |
| `-Install` | Corre `npm ci` en el worktree en vez de la junction |
| `-Name mi-caso` | Nombre corto para rama y worktree |

## Estado de una corrida

Cada corrida escribe `status.json` junto al log. Para consultarlo o esperar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/status.ps1 -RunId mi-run -WaitMinutes 2
```

Exit 0 = estado terminal, 1 = sigue corriendo, 2 = no existe. Imprime `STATE`, `PHASE`, `ATTEMPT`, `WORKTREE`, `LOG`, `VERIFY_EXIT`, `VERDICT` y `REASONS`.

## Archivos protegidos (fallan el loop si se tocan)

`opencode.json(c)`, `.opencode/*`, `.github/*`, `package-lock.json`, `scripts/loop.ps1`, `scripts/verify.ps1`, `scripts/review.ps1`, `scripts/opencode-lib.ps1`, `scripts/status.ps1`, `scripts/install.ps1`, `*.env*` y `.loop/*`.

## Notas

- Los cambios sin commitear del checkout principal **no** entran al worktree: se parte del ultimo commit de la rama base.
- `package.json` si se puede modificar (algunas tareas lo necesitan), pero requiere revision humana.
- El log y el estado de cada corrida quedan en `%TEMP%\opencode\loops\<RunId>\` (`loop.json`, `status.json`, transcripts).
- Agentes y proveedores disponibles: `agents/registry.json` y `scripts/agents.ps1`.
- Supervisar sin polling manual: `/task` ya lanza el motor desacoplado y espera con `status.ps1`.
