import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS, TALLER } from '../../src/levels/index.ts'; import { EN_LEVELS } from '../../src/ui/i18n.ts';
const todos = [...LEVELS, ...TALLER].map((f) => f());
test('todos los mapas, también las muestras, tienen nombre y pista en inglés', () => { for (const l of todos) assert.ok(EN_LEVELS[l.id], `sin traducir: ${l.id} | ${l.name} | ${l.hint}`); });
test('ninguna traducción se queda sin mapa', () => { for (const id of Object.keys(EN_LEVELS)) assert.ok(todos.some((l) => l.id === id), `sobra: ${id}`); });
