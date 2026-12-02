# claude-mods

Mods personales para Claude Code (marketplace `paumadu-mods`).

| Mod | Qué hace | Comando |
|---|---|---|
| `modo-aprendiz` | Añade una frase `💡` explicando cada concepto nuevo, sin repetir los ya explicados en la sesión. | `/aprendiz [lista\|olvidar\|on\|off]` |
| `mission-control` | Panel lateral en tiempo real con los subagentes en paralelo: estado (en curso, terminado, error) y tarea. | `/mission-control [limpiar]` |
| `prompt-enhancer` | Convierte una idea suelta en un prompt con Objetivo, Contexto, Restricciones y Formato de salida, y lo deja en la caja de texto para editarlo. Botón ✨ encima del prompt. | `/mejorar <idea>` |
| `modelo-justo` | Elige Haiku, Sonnet u Opus por una regla de puntuación visible (`modelo-justo/hooks/rule.ts`) y avisa en cada cambio. | `/modelo-justo [regla\|auto\|off\|haiku\|sonnet\|opus\|probar <texto>]` |

## Instalación

En una sesión de terminal (repositorio privado: hace falta `gh auth login` y `gh auth setup-git`):

```
/plugin install modo-aprendiz --marketplace PauMadu/claude-mods
```

Desde una shell:

```bash
claude plugin install mission-control --marketplace PauMadu/claude-mods
```

Repite con `prompt-enhancer` y `modelo-justo`. Se instalan a nivel de usuario y valen para todos los proyectos.

## Desactivar

```bash
claude plugin disable <mod>
```
