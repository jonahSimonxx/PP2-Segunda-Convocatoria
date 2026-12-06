# Agentes y proveedores

`registry.json` es la lista de lo que el loop puede usar. `scripts/agents.ps1` la contrasta con la máquina:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/agents.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/agents.ps1 -Role reviewer -Json
```

Estados posibles: `active`, `key-set`, `pending`, `blocked`, `not-installed`.

## Dos niveles

| Nivel | Qué aporta | Esfuerzo |
| --- | --- | --- |
| **Proveedor** | Modelos vía OpenCode (`proveedor/modelo`) | Bajo: credencial y reiniciar |
| **CLI** | Otro ejecutable con su propia auth | Alto: adaptador + checklist |

El loop hoy ejecuta todo con OpenCode. Un proveedor nuevo no requiere código: alcanza con `-ImplementerModel` / `-ReviewerModel`.

## Agregar un proveedor

1. Crear la API key en el proveedor.
2. Definirla en el entorno (`MISTRAL_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, etc.) o con `opencode auth login`.
3. **Reiniciar el servicio de OpenCode**: el proceso que ya está corriendo no ve variables nuevas.
4. Verificar `opencode models` y que aparezca el prefijo del proveedor.
5. Correr `scripts/agents.ps1` (debe pasar a `active`) y una revisión de humo con `-ReviewerModel proveedor/modelo`.

Mistral ya está en el registro: falta la API key de La Plateforme. La cuenta sola no habilita la API.

## Agregar un CLI

Antes de escribir un adaptador, el agente tiene que pasar este checklist:

- [ ] Modo no interactivo (una instrucción y salida, sin TUI).
- [ ] Lee archivos del directorio de trabajo.
- [ ] Permite elegir modelo o al menos identifica el que usa.
- [ ] Devuelve exit code real.
- [ ] Salida parseable (texto o JSON) y sin prompts colgados.
- [ ] Para revisor: forma de impedir edición y ejecución (sandbox o flags).

Si falla uno de los últimos dos, puede usarse como implementador pero **no** como revisor.

### Contrato del adaptador

- Implementador: recibe un brief, trabaja en el worktree y devuelve texto plano. Puede editar.
- Revisor: solo lectura, sin red, y devuelve **solo** un bloque JSON `{"verdict":"APPROVED|REJECTED","reasons":[],"files":[]}`.
- El adaptador debe propagar el exit code y respetar el timeout del loop.

Cada CLI nuevo se registra en `registry.json` con `headless`, `roles` y `status`; el loop no cambia.

## Roles y guardrail

- El loop aborta si implementador y revisor son el mismo modelo.
- Con `-RequireDifferentProvider` aborta además si comparten proveedor (prefijo antes de `/`).
- Sin ese flag, avisa cuando comparten proveedor. Hoy los dos modelos por defecto son `opencode/*`, así que el aviso aparece: es esperado hasta conectar Mistral u otro proveedor.

## Instalación global

Las definiciones globales (agentes y comando `/task`) están en `agents/defs/`:

```
agents/defs/agents/implementer.md
agents/defs/agents/reviewer.md
agents/defs/agents/loop-orchestrator.md
agents/defs/commands/task.md
```

`scripts/install.ps1` las copia a la configuración global de OpenCode junto con el motor:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install.ps1 -Check   # solo compara hashes
```

Destino por defecto: `%USERPROFILE%\.config\opencode`

- `scripts/*.ps1` y `registry.json` -> `<config>\loop\`
- `defs\agents\*.md` -> `<config>\agents\`
- `defs\commands\*.md` -> `<config>\commands\`

Con eso, `/task <texto>` funciona en cualquier proyecto sin copiar nada. El comando usa `agent: loop-orchestrator` con `subagent: true`; el orquestador lanza el motor desacoplado y hace polling con `status.ps1`. Override por proyecto: `.opencode/loop.json` (verify, rutas) y `.opencode/agents` si hace falta.

## Notas

- `kilo` está instalado pero bloqueado por login (403/429). No se usa hasta resolver la auth.
- Los CLIs listados como `not-installed` son candidatos: no se asume que sirvan de revisor hasta verificar el checklist.
