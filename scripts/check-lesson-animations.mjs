import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { stories } from '../src/lib/university/animations/illustrations.ts';
import { diagrams } from '../src/lib/university/animations/diagrams.ts';

const courses = JSON.parse(
	readFileSync(new URL('../../leget-db/database/data/university.json', import.meta.url), 'utf8')
);
const seen = new Set();
const scripts = new Set();
for (const course of courses) {
	for (const lesson of course.curriculum.lessons) {
		const key = course.slug + '/' + lesson.id;
		assert(!seen.has(key), key);
		seen.add(key);
		if (key === 'design-planning/lesson-1') {
			assert.equal(lesson.title, 'Как превратить привычки семьи в задание для дизайнера');
			continue;
		}
		const story = stories[key],
			task = diagrams[key];
		assert(Boolean(story) !== Boolean(task), 'Нужен один сценарий для ' + key);
		assert.equal((story ?? task).title, lesson.title, key);
		const captions = JSON.stringify(story?.captions ?? task.steps);
		assert(!scripts.has(captions), 'Повтор сценария ' + key);
		scripts.add(captions);
		if (story) {
			const frames = [
				[0, 0],
				[1, 0],
				[1, 1]
			].map(([a, b]) => story.draw(a, b));
			assert.equal(new Set(frames.map((f) => JSON.stringify(f))).size, 3, key);
			for (const s of frames.flat())
				assert([s.x, s.y, s.w, s.h].every(Number.isFinite) && s.w >= 0 && s.h >= 0, key);
		} else {
			const rows = lesson.sections.find((s) => s.diagram?.length)?.diagram;
			assert(rows && rows.every((row) => row.length === rows[0].length), key);
			assert(task.steps.length >= 2, key);
			for (const [cells, caption] of task.steps)
				assert(
					caption &&
						cells.length &&
						cells.every((n) => Number.isInteger(n) && n >= 0 && n < rows.flat().length),
					key
				);
		}
	}
}
for (const key of [...Object.keys(stories), ...Object.keys(diagrams)]) assert(seen.has(key), key);
console.log('Проверено сценариев уроков — ' + seen.size);
