#!/bin/bash
export CARDS_WS="$(cd "$(dirname "$0")/../.." && pwd)"
exec bash "$HOME/.claude/skills/cards/scripts/board-live.command" "$@"
